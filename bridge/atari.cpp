// -----------------------------------------------------------------------------
// This file is part of Silicium Online
//
// Copyright (C) Dirk W. Hoffmann. www.dirkwhoffmann.de
// Licensed under the GNU General Public License v3
//
// See https://www.gnu.org for license information
// -----------------------------------------------------------------------------

// The functions called by the web page. They all run in the page's main thread,
// the emulator has its own thread.

#include "Tiara.h"
#include "CartPort.h"
#include "utl/io/Parser.h"
#include <emscripten.h>
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <format>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace tiara;

static Tiara *emu = nullptr;

// Audio samples on their way to the browser (the left channel comes first)
static constexpr int audioChunk = 1024;
static float audio[2 * audioChunk];

// The picture returned by lockTexture() and its number. There are no half pictures (see src/emulator/video.ts).
static Texel picture[Texture::texels];
static int textureInfo[3] = { 0, 1, 1 };

// The reason why the latest function has failed
static std::string lastError;

// Calls a function and returns false if it has thrown an exception
template <class F> static bool guarded(F &&fn)
{
    try { fn(); return true; }
    catch (std::bad_alloc &) { lastError = "There is not enough memory."; }
    catch (std::exception &e) { lastError = e.what(); }
    catch (...) { lastError = "Unknown error"; }
    fprintf(stderr, "%s\n", lastError.c_str());
    return false;
}

#include "shell.h"

// Progress of loadVm() (0 = loading, 1 = done, 2 = done, but the machine didn't start, -1 = failed)
static std::atomic<int> loadState = 0;

// The number of jobs loadVm() has started in the shell: the first one selects the console,
// the second one runs the setup script
static std::atomic<int> loadJobs = 0;

// The reason why loadVm() has failed. Written before the state is set.
static std::string loadError;

// Progress of takeSnapshot() and restoreSnapshot() (0 = busy, 1 = done, -1 = failed)
static std::atomic<int> snapshotState = 0;

// The reason why the snapshot has failed. Written before the state is set.
static std::string snapshotError;

// Set if the CPU clock has been replaced by the one of a snapshot
static std::atomic<bool> clockHasJumped = false;

// Set if a setup script has been executed, which may have changed the texture format
static std::atomic<bool> updateFormat = false;

// Called by the emulator thread
static void onMessage(const void *, Message msg, std::exception_ptr exception)
{
    onShellMessage(msg);

    switch (msg.type) {

        case Msg::WORKSPACE_LOADED:

            updateFormat = true;
            loadState = 1;
            break;

        case Msg::RSH_DONE:

            // The script ignores errors that occur while the machine is switched on
            if (loadState == 0 && --loadJobs == 0) loadState = 2;
            break;

        case Msg::RSH_ERROR:

            if (loadState != 0) break;
            loadError = "The setup script of the virtual machine contains an error.";
            try { if (exception) std::rethrow_exception(exception); }
            catch (std::exception &e) { loadError = e.what(); }
            catch (...) { }
            loadState = -1;
            break;

        case Msg::SNAPSHOT_SAVED:
        case Msg::SNAPSHOT_RESTORED:

            if (exception) {
                snapshotError = "Unknown error";
                try { std::rethrow_exception(exception); }
                catch (utl::Error &e) { snapshotError = e.what(); }
                catch (std::exception &) {

                    // Snapshots are small, so the size in the file must be wrong if restoring fails
                    snapshotError = msg.type == Msg::SNAPSHOT_SAVED ? "There is not enough memory." : "The snapshot is damaged.";
                }
                catch (...) { }
            }
            if (msg.type == Msg::SNAPSHOT_RESTORED) clockHasJumped = true;
            snapshotState = exception ? -1 : 1;
            break;

        default:
            break;
    }
}

// Copies a file into a buffer the page has to free
static u8 *fileToBuffer(const std::filesystem::path &path, int *size)
{
    auto length = std::filesystem::file_size(path);
    auto *buffer = (u8 *)malloc(length);
    if (!buffer) throw std::runtime_error("There is not enough memory.");

    std::ifstream(path, std::ios::binary).read((char *)buffer, std::streamsize(length));
    *size = int(length);
    return buffer;
}

// Stores a file in the browser's memory while a function uses it. Only the last part of the name is used.
template <class F> static bool withFile(const char *name, const u8 *data, int size, F &&fn)
{
    auto path = std::filesystem::path("/tmp") / std::filesystem::path(name).filename();
    bool ok = guarded([&] {

        std::ofstream(path, std::ios::binary).write((const char *)data, size);
        fn(path);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return ok;
}

/* Stops all threads and lets the browser free the memory. Afterwards, no other function
 * may be called. Emscripten has no such function. Its main thread waits forever for
 * messages from other threads, which keeps the entire memory alive. The wait ends if it
 * is woken up while pthread_self() returns 0, which means that there is no runtime.
 */
#ifdef __EMSCRIPTEN_PTHREADS__
EM_JS(void, stopRuntime, (), {
    const self = _pthread_self();
    PThread.terminateAllThreads();
    ABORT = true;
    _pthread_self = () => 0;
    Atomics.notify(HEAP32, self >> 2);
});
#else
EM_JS(void, stopRuntime, (), { ABORT = true; });
#endif

extern "C" {

EMSCRIPTEN_KEEPALIVE void closeEmulator() { stopRuntime(); }

EMSCRIPTEN_KEEPALIVE int texWidth() { return int(Texture::width); }
EMSCRIPTEN_KEEPALIVE int texHeight() { return int(Texture::height); }

EMSCRIPTEN_KEEPALIVE bool launch()
{
    return guarded([] {

        emu = new Tiara();
        emu->launch(emu, onMessage);     // Without a listener, no messages are sent

        updateFormat = true;
    });
}

EMSCRIPTEN_KEEPALIVE const char *getLastError() { return lastError.c_str(); }


//
// Machine
//

// Stores a file in the browser's memory, where the emulator can access it
EMSCRIPTEN_KEEPALIVE bool writeFile(const char *path, const u8 *data, int size)
{
    return guarded([&] {

        std::filesystem::create_directories(std::filesystem::path(path).parent_path());
        std::ofstream file(path, std::ios::binary);
        file.write((const char *)data, size);
        if (!file) throw std::runtime_error(std::string("Can't write ") + path);
    });
}

// Returns the contents of a file
EMSCRIPTEN_KEEPALIVE u8 *readFile(const char *path, int *size)
{
    u8 *result = nullptr;
    guarded([&] { result = fileToBuffer(path, size); });
    return result;
}

EMSCRIPTEN_KEEPALIVE void deleteFile(const char *path)
{
    std::error_code ignored;
    std::filesystem::remove(path, ignored);
}

// Opens an RVM that has been stored with writeFile(). The emulator thread runs the
// setup script and switches the machine on. The progress is part of getStatus().
EMSCRIPTEN_KEEPALIVE bool loadVm(const char *path)
{
    loadState = 0;
    loadJobs = 2;
    return guarded([&] { emu->loadVm(path); });
}

EMSCRIPTEN_KEEPALIVE const char *getLoadError() { return loadError.c_str(); }

EMSCRIPTEN_KEEPALIVE bool run() { return guarded([] { emu->run(); }); }
EMSCRIPTEN_KEEPALIVE bool pause() { return guarded([] { emu->pause(); }); }
EMSCRIPTEN_KEEPALIVE void wakeUp() { emu->wakeUp(); }
EMSCRIPTEN_KEEPALIVE bool powerOff() { return guarded([] { emu->powerOff(); }); }
EMSCRIPTEN_KEEPALIVE bool hardReset() { return guarded([] { emu->hardReset(); }); }
EMSCRIPTEN_KEEPALIVE bool softReset() { return guarded([] { emu->softReset(); }); }

// Describes the state of the machine. The first numbers are the power state, the pause
// state, the warp state, the frequency in MHz, the refresh rate, the CPU load, the fill
// level of the audio buffer, and the progress of loadVm(). They are followed by the presence
// of a cartridge, the switches (1 = black and white, 1 = left player is an amateur, 1 = right
// player is an amateur), and the devices in both control ports (see ControlPortDevice).
EMSCRIPTEN_KEEPALIVE const double *getStatus()
{
    static double status[14];
    static double mhz = 0, then = 0;
    static i64 clock = 0;

    // Update the frequency every 16 frames of a 60 Hz display. The core would include the jump of the clock
    // that is caused by a snapshot.
    if (auto now = emscripten_get_now(); now - then >= 16 * 1000 / 60.0) {

        auto cycles = emu->cpu.getInfo().cycle;
        bool restored = clockHasJumped.exchange(false);
        if (!restored && cycles >= clock) mhz = 0.5 * mhz + 0.5 * double(cycles - clock) / (1000 * (now - then));
        then = now;
        clock = cycles;
    }

    auto metrics = emu->getMetrics();
    double *p = status;
    *p++ = emu->isPoweredOn();
    *p++ = emu->isPaused();
    *p++ = emu->isWarping();
    *p++ = mhz;
    *p++ = metrics.fps;
    *p++ = metrics.cpuLoad;
    *p++ = emu->audioPort.getMetrics().fillLevel;
    *p++ = loadState;

    *p++ = emu->getCartridgeInfo().type != CartType::UNKNOWN;
    *p++ = emu->getSwitch(PanelSwitch::COLOR);
    *p++ = emu->getSwitch(PanelSwitch::DIFF_A);
    *p++ = emu->getSwitch(PanelSwitch::DIFF_B);
    *p++ = double(emu->get(Opt::PORT_DEVICE, 0));
    *p++ = double(emu->get(Opt::PORT_DEVICE, 1));
    return status;
}


//
// Media
//

// Inserts a cartridge and resets the machine. The type is derived from the contents.
EMSCRIPTEN_KEEPALIVE bool attachCartridge(const char *name, const u8 *data, int size)
{
    return withFile(name, data, size, [](auto &path) { emu->attachCartridge(path); });
}

EMSCRIPTEN_KEEPALIVE bool detachCartridge() { return guarded([] { emu->detachCartridge(); }); }

// Returns the cartridge and stores the size. The caller frees the memory.
EMSCRIPTEN_KEEPALIVE u8 *exportCartridge(int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path folder = "/tmp/export";
    guarded([&] {

        if (!emu->cartPort.cartPort->hasCartridge()) throw std::runtime_error("There is no cartridge.");
        std::filesystem::create_directories(folder);
        result = fileToBuffer(folder / emu->cartPort.cartPort->exportCartridge(folder), size);
    });

    std::error_code ignored;
    std::filesystem::remove_all(folder, ignored);
    return result;
}

// Describes the cartridge, one item per line: the title, the type, the video standard, and the controller
EMSCRIPTEN_KEEPALIVE const char *getCartridgeInfo()
{
    static std::string text;
    auto info = emu->getCartridgeInfo();

    text = std::format("{}\n{}\n{}\n{}", info.title, CartTypeEnum::key(info.type),
                       CartVideoEnum::key(info.video), CartControllerEnum::key(info.controller));
    return text.c_str();
}


//
// Snapshots
//

// Saves a snapshot and a screenshot into the RVM, where the page can fetch them with
// readFile(). The emulator thread does the work. The progress is returned by getSnapshotState().
EMSCRIPTEN_KEEPALIVE bool takeSnapshot()
{
    return guarded([] {
        snapshotState = 0;
        emu->saveSnapshotAsync(utl::Compressor::LZ4);
    });
}

// Restores a snapshot that has been stored with writeFile() (see takeSnapshot). Waits for the emulator
// thread, because loadSnapshotAsync() doesn't report files that are not a snapshot.
EMSCRIPTEN_KEEPALIVE bool restoreSnapshot(const char *path)
{
    snapshotState = 0;
    bool ok = guarded([&] { emu->atari.loadSnapshot(std::filesystem::path(path)); });

    // The core has usually sent a message already
    if (!ok && snapshotState == 0) { snapshotError = lastError; snapshotState = -1; }
    return true;
}

EMSCRIPTEN_KEEPALIVE int getSnapshotState() { return snapshotState; }
EMSCRIPTEN_KEEPALIVE const char *getSnapshotError() { return snapshotError.c_str(); }


//
// Settings
//

// Returns the value of an option, such as "TIA.REVISION"
EMSCRIPTEN_KEEPALIVE double getOption(const char *name, int id)
{
    double result = 0;
    guarded([&] { result = double(emu->get(utl::parseEnum<Opt, OptEnum>(name), id)); });
    return result;
}

// Sets an option of a single component, or of all components if the id is negative
EMSCRIPTEN_KEEPALIVE bool setOption(const char *name, double value, int id)
{
    return guarded([&] {

        auto opt = utl::parseEnum<Opt, OptEnum>(name);
        id < 0 ? emu->set(opt, i64(value)) : emu->set(opt, i64(value), id);
    });
}

// Returns the factory setting of an option
EMSCRIPTEN_KEEPALIVE double getDefault(const char *name, int id)
{
    double result = 0;
    guarded([&] { result = double(Tiara::getDefault(utl::parseEnum<Opt, OptEnum>(name), id)); });
    return result;
}

// Returns all settings in form of a script. The text is valid until the next call.
EMSCRIPTEN_KEEPALIVE const char *exportConfig()
{
    static std::string text;
    text.clear();
    guarded([] {

        std::ostringstream stream;
        emu->exportConfig(stream);
        text = stream.str();
    });
    return text.c_str();
}


//
// Switches and controllers (nr is 0 or 1)
//

// Operates a switch of the console (numbered as in PanelSwitch)
EMSCRIPTEN_KEEPALIVE void setSwitch(int nr, bool value)
{
    guarded([&] { emu->setSwitchAsync(PanelSwitch(nr), value); });
}

EMSCRIPTEN_KEEPALIVE void triggerJoystick(int nr, int action)
{
    guarded([&] { emu->joystickAsync(nr, GamePadAction(action)); });
}

// Turns the knob of a paddle (the entire range is 2.0). Each port has two of them.
EMSCRIPTEN_KEEPALIVE void movePaddle(int nr, int paddle, double delta)
{
    guarded([&] { emu->movePaddleAsync(nr, paddle, delta); });
}

EMSCRIPTEN_KEEPALIVE void pressPaddle(int nr, int paddle, bool down)
{
    guarded([&] { emu->paddleButtonAsync(nr, paddle, down); });
}

// Presses or releases a key of a keypad (numbered as in KeypadKey)
EMSCRIPTEN_KEEPALIVE void pressKeypad(int nr, int key, bool down)
{
    guarded([&] { emu->keypadAsync(nr, KeypadKey(key), down); });
}


//
// Inspectors (see src/atari/inspector.svelte.ts). Numbers are formatted as in DasmNumbers. Tables are returned as text
// with one row per line, whose cells are separated by the character 31. They are valid until the next call.
//

// Called when the first inspector is opened and the last one is closed. While the machine runs, the emulator thread
// records the state of all components, because reading them directly is only safe if it is paused.
EMSCRIPTEN_KEEPALIVE void setInspecting(bool value)
{
    guarded([&] { emu->setAutoInspectionMaskAsync(value ? ~u64(0) : 0); });
}

// Determines if the CPU records the executed instructions
EMSCRIPTEN_KEEPALIVE void setTracing(bool value)
{
    guarded([&] { value ? emu->trackOnAsync(0) : emu->trackOffAsync(0); });
}

// Only possible if the machine is paused. It runs for a moment until the destination is reached (0 = the next
// instruction, 1 = the same, but without entering subroutines, 2 = the next cycle, 3 = the next line, 4 = the next frame).
EMSCRIPTEN_KEEPALIVE bool step(int kind)
{
    return guarded([&] {
        switch (kind) {
            case 0:  emu->stepInto(); break;
            case 1:  emu->stepOver(); break;
            case 2:  emu->stepCycle(); break;
            case 3:  emu->finishLine(); break;
            default: emu->finishFrame(); break;
        }
    });
}

EMSCRIPTEN_KEEPALIVE bool isPaused() { return emu->isPaused(); }

// Returns the frame, the line, and the color clock cycle, followed by the trap that pauses the machine at a certain
// position (1 = switched on, 0 = switched off, -1 = missing), its line, and its cycle
EMSCRIPTEN_KEEPALIVE const double *getBeam()
{
    static double result[6];
    guarded([] {

        const auto info = emu->isPaused() ? emu->atari.getInfo() : emu->atari.getCachedInfo();
        auto trap = emu->logicAnalyzer.beamtraps.guardNr(0);
        double *p = result;
        *p++ = double(info.frame);
        *p++ = double(info.vpos);
        *p++ = double(info.hpos);
        *p++ = trap ? trap->enabled : -1;
        *p++ = trap ? double(trap->addr >> 16) : 0;
        *p++ = trap ? double(trap->addr & 0xFFFF) : 0;
    });
    return result;
}

// Switches the trap on or off and moves it. Fails if there is no such position.
EMSCRIPTEN_KEEPALIVE bool setBeamTrap(bool enabled, int line, int cycle)
{
    return guarded([&] {

        if (line >= Texture::height || cycle >= Texture::width) throw std::runtime_error("There is no such position.");
        auto &traps = emu->logicAnalyzer.beamtraps;
        auto addr = u32(line << 16 | cycle);
        auto trap = traps.guardNr(0);
        if (!trap) { if (enabled) traps.setAt(addr); return; }
        if (trap->enabled != enabled) enabled ? traps.enable(0) : traps.disable(0);
        if (trap->addr != addr) traps.moveTo(0, addr);
    });
}

// Returns the address of the current instruction, PC, SP, A, X, Y, the status register, the IRQ, NMI, and RDY line, and
// whether the CPU is jammed or in the middle of an instruction
EMSCRIPTEN_KEEPALIVE const double *getCpu()
{
    static double result[12];
    guarded([] {

        const auto info = emu->isPaused() ? emu->cpu.getInfo() : emu->cpu.getCachedInfo();
        double *p = result;
        for (auto value : { info.pc0, info.pc }) *p++ = value;
        for (auto value : { info.sp, info.a, info.x, info.y, info.sr, info.irq, info.nmi }) *p++ = value;
        *p++ = info.rdy;
        *p++ = emu->cpu.getInfo().jammed;
        *p++ = info.next != 0;
    });
    return result;
}

// Disassembles the memory. The cells are the address as a number, the breakpoint (0 = none, 1 = enabled, 2 = disabled),
// the address, the bytes, and the instruction.
EMSCRIPTEN_KEEPALIVE const char *getCode(int start, int count, int numbers)
{
    static std::string text;
    text.clear();
    guarded([&] {

        auto &dbg = emu->cpu.debugger;
        auto format = DasmNumbers(numbers);
        u16 addr = u16(start);

        for (int i = 0; i < count; i++) {

            isize length = 0;
            auto instr = dbg.disassemble(addr, "%i", format, &length);
            auto guard = emu->cpu.breakpoints.guardAt(addr);
            text += std::format("{}\x1f{}\x1f{}\x1f{}\x1f{}\n", addr, !guard ? 0 : guard->enabled ? 1 : 2,
                                dbg.disassemble(addr, "%p", format), dbg.disassemble(addr, "%b", format), instr);
            addr += u16(std::max(length, isize(1)));
        }
    });
    return text.c_str();
}

// Returns the recorded instructions. The cells are the address as a number, the address, the flags, and the instruction.
EMSCRIPTEN_KEEPALIVE const char *getTrace(int numbers)
{
    static std::string text;
    text.clear();
    guarded([&] {

        auto &dbg = emu->cpu.debugger;
        auto format = DasmNumbers(numbers);
        for (isize i = 0, count = dbg.loggedInstructions(); i < count; i++) {

            text += std::format("{}\x1f{}\x1f{}\x1f{}\n", dbg.logEntry(i).pc, dbg.disassembleRecorded(i, "%p", format),
                                dbg.disassembleRecorded(i, "%f"), dbg.disassembleRecorded(i, "%i", format));
        }
    });
    return text.c_str();
}

EMSCRIPTEN_KEEPALIVE void clearTrace() { guarded([] { emu->cpu.debugger.clearLog(); }); }

// Returns the bank of the cartridge, followed by the types of the 64 blocks of 128 bytes (see MemType)
EMSCRIPTEN_KEEPALIVE const double *getMemory()
{
    static double result[65];
    guarded([] {

        const auto info = emu->mem.getInfo();
        double *p = result;
        *p++ = double(emu->getBank());
        for (auto type : info.source) *p++ = double(type);
    });
    return result;
}

// Returns rows with a certain number of bytes, which must not cross a block. The cells are the numbers and the characters.
EMSCRIPTEN_KEEPALIVE const char *getBytes(int start, int rows, int count, bool decimal)
{
    static std::string text;
    text.clear();
    guarded([&] {

        auto &dbg = emu->mem.debugger;
        const auto info = emu->mem.getInfo();
        for (int i = 0, addr = start; i < rows && addr < 0x2000; i++, addr += count) {

            auto type = info.source[addr >> 7];
            text += std::format("{}\x1f{}\n", decimal ? dbg.decDump(type, u16(addr), count) : dbg.hexDump(type, u16(addr), count),
                                dbg.ascDump(type, u16(addr), count));
        }
    });
    return text.c_str();
}

// Returns the state of the PIA. For both ports: register, direction, the bits driven by the controllers or switches, and
// the resulting value. Then the value of the timer, its prescaler and interval, and the enabled and pending interrupts.
EMSCRIPTEN_KEEPALIVE const double *getPia()
{
    static double result[13];
    guarded([] {

        const auto info = emu->isPaused() ? emu->pia.getInfo() : emu->pia.getCachedInfo();
        double *p = result;
        for (auto &port : { info.portA, info.portB }) { *p++ = port.reg; *p++ = port.dir; *p++ = port.ext; *p++ = port.port; }
        *p++ = info.timer.intim;
        *p++ = double(info.timer.counter);
        *p++ = double(info.timer.interval);
        *p++ = info.irq.intena;
        *p++ = info.irq.instat;
    });
    return result;
}

// Returns the registers of the TIA and their guards (bit 0 = write-protected, bit 1 = the machine is paused when the
// register is written), the 4-bit and the 5-bit shift registers of both sound channels, and the state of the audio buffer
EMSCRIPTEN_KEEPALIVE const double *getTia()
{
    static double result[135];
    guarded([] {

        const auto info = emu->isPaused() ? emu->tia.getInfo() : emu->tia.getCachedInfo();
        const auto config = emu->tia.getConfig();
        const auto metrics = emu->audioPort.getMetrics();
        double *p = result;
        for (auto value : info.regs) *p++ = value;
        for (int i = 0; i < 64; i++) *p++ = double((config.lockMask >> i & 1) | (config.watchMask >> i & 1) << 1);
        for (auto value : info.poly4) *p++ = value;
        for (auto value : info.poly5) *p++ = value;
        *p++ = metrics.fillLevel;
        *p++ = double(metrics.bufferUnderflows);
        *p++ = double(metrics.bufferOverflows);
    });
    return result;
}

// Protects a register of the TIA from being written, or pauses the machine when it is written (see getTia)
EMSCRIPTEN_KEEPALIVE bool toggleRegister(int nr, bool watch)
{
    return guarded([&] { watch ? emu->tia.toggleRegWatch(TIARegister(nr)) : emu->tia.toggleRegLock(TIARegister(nr)); });
}

// Writes a register of the TIA and protects it, because the game would change it back
EMSCRIPTEN_KEEPALIVE bool forceRegister(int nr, int value)
{
    return guarded([&] { emu->forceRegister(TIARegister(nr), u8(value)); });
}

// Draws a waveform (0, 1 = the left and the right output, 2, 3 = the sound channels of the TIA). Returns RGBA pixels.
EMSCRIPTEN_KEEPALIVE const u32 *drawWaveform(int width, int height, int channel)
{
    static std::vector<u32> pixels;
    static float amplitude[4] = { 0.001f, 0.001f, 0.001f, 0.001f };
    guarded([&] {
        pixels.assign(size_t(width) * height, 0);
        amplitude[channel & 3] = emu->audioPort.draw(pixels.data(), width, height, amplitude[channel & 3], 0xFF808080, channel & 3);
    });
    return pixels.data();
}

// Returns the clocks of the CPU and the TIA (in frames) in the first row. The others describe the event slots:
// name, event, trigger cycle, frame (relative to the current one), line, cycle, and the time until the event is due.
// If nothing is pending, the last five cells are missing.
EMSCRIPTEN_KEEPALIVE const char *getEvents()
{
    static std::string text;
    text.clear();
    guarded([] {

        const auto info = emu->isPaused() ? emu->atari.getInfo() : emu->atari.getCachedInfo();
        text = std::format("{}\x1f{}\n", info.cpuProgress, info.frame);
        for (long i = 0; i < SLOT_COUNT; i++) {

            auto &slot = info.slotInfo[i];
            text += std::format("{}\x1f{}", EventSlotEnum::key(EventSlot(i)), slot.eventName ? slot.eventName : "");
            if (slot.eventName && slot.trigger != NEVER) {
                text += std::format("\x1f{}\x1f{}\x1f{}\x1f{}\x1f{}", slot.trigger, slot.frameRel, slot.vpos, slot.hpos, slot.triggerRel);
            }
            text += '\n';
        }
    });
    return text.c_str();
}

// The samples of the logic analyzer that are shown
static std::vector<LogicAnalyzerSample> samples;

// Returns the state of the logic analyzer: if it is connected, its probes, their addresses, and the number of samples. They
// are followed by the latest samples. See readLogic in src/atari/inspector.svelte.ts for the order.
EMSCRIPTEN_KEEPALIVE const double *getLogic(int count)
{
    static std::vector<double> result;
    result.clear();
    guarded([&] {

        const auto config = emu->logicAnalyzer.getConfig();
        samples = emu->logicAnalyzer.getTrace();
        if (isize(samples.size()) > count) samples.erase(samples.begin(), samples.end() - count);

        auto put = [](auto... values) { (result.push_back(double(values)), ...); };
        put(config.connect);
        for (auto probe : config.channel) put(probe);
        for (auto addr : config.addr) put(addr);
        put(samples.size());
        for (auto &s : samples) {

            // The register the CPU writes to, and the XRay channel it belongs to
            const bool writes = s.state.reg != TIA_VOID;
            const auto channel = writes ? Tiara::getXRayChannel(TIARegister(s.state.reg)) : std::nullopt;
            put(s.frame, s.vpos, s.hpos, s.cycle, s.read, s.state.is(XRAY_RDY), s.state.addrBus, s.state.dataBus);
            put(writes ? int(s.state.reg) : -1, channel ? long(*channel) : -1);
            for (auto value : s.values) put(value);
        }
    });
    if (result.size() < 10) result.assign(10, 0);
    return result.data();
}

// Returns the name of the register or memory area on the address bus of each sample. Has to be called after getLogic().
EMSCRIPTEN_KEEPALIVE const char *getSymbols()
{
    static std::string text;
    text.clear();
    guarded([] { for (auto &s : samples) text += Tiara::symbolize(s.state.addrBus, s.read) + "\n"; });
    return text.c_str();
}

// Returns the settings of the XRay view: mode, overlay, its style and opacity, the layers, the channels, and the colors
EMSCRIPTEN_KEEPALIVE const double *getXray()
{
    static double result[5 + XRAY_CHANNEL_COUNT + XRAY_COLOR_COUNT];
    guarded([] {

        const auto config = emu->xray.getConfig();
        double *p = result;
        *p++ = double(config.mode);
        *p++ = config.overlay;
        *p++ = double(config.displayMode);
        *p++ = config.opacity;
        *p++ = config.cutLayers;
        for (auto channel : config.channel) *p++ = channel;
        for (auto color : config.color) *p++ = color & 0xFFFFFF;
    });
    return result;
}

static GuardsAPI &guards(bool watch) { return watch ? emu->cpu.watchpoints : emu->cpu.breakpoints; }

// Returns the breakpoints or watchpoints. The cells are the address and the state.
EMSCRIPTEN_KEEPALIVE const char *getGuards(bool watch)
{
    static std::string text;
    text.clear();
    guarded([&] {
        for (isize i = 0; auto guard = guards(watch).guardNr(i); i++) text += std::format("{}\x1f{}\n", guard->addr, int(guard->enabled));
    });
    return text.c_str();
}

// These functions fail if the address is already in use
EMSCRIPTEN_KEEPALIVE bool addGuard(bool watch, int addr) { return guarded([&] { guards(watch).setAt(u32(addr)); }); }
EMSCRIPTEN_KEEPALIVE bool moveGuard(bool watch, int nr, int addr) { return guarded([&] { guards(watch).moveTo(nr, u32(addr)); }); }
EMSCRIPTEN_KEEPALIVE bool toggleGuard(bool watch, int nr) { return guarded([&] { guards(watch).toggle(nr); }); }
EMSCRIPTEN_KEEPALIVE bool removeGuard(bool watch, int nr) { return guarded([&] { guards(watch).remove(nr); }); }


//
// Video
//

EMSCRIPTEN_KEEPALIVE void setRefreshRate(int hz)
{
    guarded([&] { emu->set(Opt::HOST_REFRESH_RATE, hz); });
}

// Selects the byte order expected by WebGL
static void applyTextureFormat()
{
    if (updateFormat.exchange(false)) guarded([] { emu->set(Opt::HOST_TEX_FORMAT, i64(TexFormat::ABGR)); });
}

// Returns the 128 colors of the TIA, which depend on the video settings
EMSCRIPTEN_KEEPALIVE const u32 *getPalette()
{
    static u32 result[128];
    applyTextureFormat();
    guarded([] { for (isize i = 0; i < 128; i++) result[i] = u32(emu->tia.getColor(i)); });
    return result;
}

// Copies a picture. In the copy, each line starts 34 texels later than in the emulator. This puts the visible part in
// the middle of the line (see Si2600Renderer.cpp).
static void copyTexture(const Texture &texture, Texel *target)
{
    constexpr isize offset = 34;
    auto *end = std::copy(texture.pixels.ptr + offset, texture.pixels.ptr + Texture::texels, target);
    std::fill(end, target + Texture::texels, Texture::black);
}

// Returns the latest picture
EMSCRIPTEN_KEEPALIVE const u32 *lockTexture()
{
    applyTextureFormat();

    emu->withTexture([](const Texture &texture) {

        copyTexture(texture, picture);
        textureInfo[0] = int(texture.nr);
    });
    return picture;
}

// Returns the picture drawn by the XRay view
EMSCRIPTEN_KEEPALIVE const u32 *getXrayTexture()
{
    static Texel result[Texture::texels];
    applyTextureFormat();
    guarded([] { emu->withXRayTexture([](const Texture &texture) { copyTexture(texture, result); }); });
    return result;
}

EMSCRIPTEN_KEEPALIVE void unlockTexture() { }
EMSCRIPTEN_KEEPALIVE const int *getTextureInfo() { return textureInfo; }

// Returns the first visible line, the number of visible lines, the refresh rate, and the number of all lines. They
// depend on the game.
EMSCRIPTEN_KEEPALIVE const int *getVideoTraits()
{
    static int result[4];
    auto traits = emu->getVideoTraits();
    result[0] = int(traits.firstVisibleLine);
    result[1] = int(traits.visibleHeight);
    result[2] = int(traits.fps);
    result[3] = int(traits.height);
    return result;
}


//
// Audio
//

EMSCRIPTEN_KEEPALIVE void setSampleRate(int hz)
{
    guarded([&] { emu->set(Opt::HOST_SAMPLE_RATE, hz); });
}

// Fetches the next samples. All samples that are missing are silent.
EMSCRIPTEN_KEEPALIVE const float *readAudio()
{
    emu->audioPort.copyStereo(audio, audio + audioChunk, audioChunk);
    return audio;
}

EMSCRIPTEN_KEEPALIVE int audioUnderflows() { return int(emu->audioPort.getMetrics().bufferUnderflows); }

}
