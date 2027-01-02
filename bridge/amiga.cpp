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

#include "VAmiga.h"
#include "Roms/RomManager.h"
#include "utl/io/Parser.h"
#include <algorithm>
#include <emscripten.h>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <format>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>

using namespace vamiga;

static VAmiga *emu = nullptr;

// Audio samples on their way to the browser (the left channel comes first)
static constexpr int audioChunk = 1024;
static float audio[2 * audioChunk];

// Describes the texture returned by lockTexture()
static int textureInfo[3];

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

// The number of disks that have been inserted into each drive
static std::atomic<int> insertions[4];

// State of the power LED (0 = off, 1 = dimmed, 2 = on)
static std::atomic<int> powerLed = 0;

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

// The part of the picture that is used by the running program (see getViewport)
static std::atomic<int> viewport[4];

// Called by the emulator thread
static void onMessage(const void *, Message msg, std::exception_ptr exception)
{
    onShellMessage(msg);

    switch (msg.type) {

        case Msg::WORKSPACE_LOADED:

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

        case Msg::DISK_INSERT:

            if (!exception) insertions[msg.drive.nr]++;
            break;

        case Msg::SNAPSHOT_SAVED:
        case Msg::SNAPSHOT_RESTORED:

            if (exception) {
                snapshotError = "Unknown error";
                try { std::rethrow_exception(exception); }
                catch (std::bad_alloc &) {

                    // The memory has been checked before restoring, so the size in the file must be wrong
                    snapshotError = msg.type == Msg::SNAPSHOT_SAVED ? "There is not enough memory." : "The snapshot is damaged.";
                }
                catch (std::exception &e) { snapshotError = e.what(); }
                catch (...) { }
            }
            if (msg.type == Msg::SNAPSHOT_RESTORED) clockHasJumped = true;
            snapshotState = exception ? -1 : 1;
            break;

        case Msg::VIEWPORT:

            // As in the texture, the horizontal positions start with the first HBLANK cycle
            viewport[0] = msg.viewport.hstrt - 8 * int(HBLANK_MIN);
            viewport[1] = msg.viewport.vstrt;
            viewport[2] = msg.viewport.hstop - 8 * int(HBLANK_MIN);
            viewport[3] = msg.viewport.vstop;
            break;

        case Msg::POWER_LED_ON:     powerLed = 2; break;
        case Msg::POWER_LED_DIM:    powerLed = 1; break;
        case Msg::POWER_LED_OFF:    powerLed = 0; break;
        default:                    break;
    }
}

static FloppyDriveAPI &drive(int nr) { return nr == 0 ? emu->df0 : nr == 1 ? emu->df1 : nr == 2 ? emu->df2 : emu->df3; }
static HardDriveAPI &hardDrive(int nr) { return nr == 0 ? emu->hd0 : nr == 1 ? emu->hd1 : nr == 2 ? emu->hd2 : emu->hd3; }

// The core doesn't report missing memory. Checks if two blocks can be allocated. Without
// 'volatile', the compiler removes blocks that are not used.
static bool canAllocate(usize size1, usize size2 = 1)
{
    void *volatile block1 = malloc(size1);
    void *volatile block2 = malloc(size2);
    bool result = block1 && block2;
    free(block1);
    free(block2);
    return result;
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

EMSCRIPTEN_KEEPALIVE int texWidth() { return int(Tex::width); }
EMSCRIPTEN_KEEPALIVE int texHeight() { return int(Tex::height); }

EMSCRIPTEN_KEEPALIVE bool launch()
{
    return guarded([] {

        emu = new VAmiga();
        emu->launch(emu, onMessage);     // Without a listener, no messages are sent

        // The byte order expected by WebGL
        emu->set(Opt::HOST_TEX_FORMAT, i64(TexFormat::ABGR));
    });
}

// The core accepts any file. Only allow the sizes of real Roms, which may be encrypted.
static void checkRom(int size)
{
    for (auto kb : { 8, 16, 256, 512 }) if (size == kb * 1024 || (kb >= 256 && size == kb * 1024 + 11)) return;
    throw std::runtime_error("This file is not a Rom of the Amiga.");
}

EMSCRIPTEN_KEEPALIVE bool loadRom(const u8 *data, int size)
{
    return guarded([&] { checkRom(size); emu->mem.loadRom(data, size); });
}

EMSCRIPTEN_KEEPALIVE bool loadExt(const u8 *data, int size)
{
    return guarded([&] { checkRom(size); emu->mem.loadExt(data, size); });
}

EMSCRIPTEN_KEEPALIVE bool setMemory(int chip, int slow, int fast)
{
    return guarded([&] {

        emu->set(Opt::MEM_CHIP_RAM, chip);
        emu->set(Opt::MEM_SLOW_RAM, slow);
        emu->set(Opt::MEM_FAST_RAM, fast);
    });
}

EMSCRIPTEN_KEEPALIVE bool insertAdf(int nr, const u8 *data, int size)
{
    return guarded([&] {

        emu->set(Opt::DRIVE_CONNECT, true, nr);
        drive(nr).insert({ data, size_t(size) }, retro::vault::ImageFormat::ADF, false);
    });
}

EMSCRIPTEN_KEEPALIVE bool run() { return guarded([] { emu->run(); }); }
EMSCRIPTEN_KEEPALIVE bool pause() { return guarded([] { emu->pause(); }); }
EMSCRIPTEN_KEEPALIVE void wakeUp() { emu->wakeUp(); }

EMSCRIPTEN_KEEPALIVE void key(int code, bool down)
{
    guarded([&] { down ? emu->keyboard.press(KeyCode(code)) : emu->keyboard.release(KeyCode(code)); });
}

EMSCRIPTEN_KEEPALIVE void releaseKeys()
{
    guarded([] { emu->keyboard.releaseAll(); });
}

// Returns the keys that are held down (one bit for each of the 128 keys)
EMSCRIPTEN_KEEPALIVE const u32 *getKeys()
{
    static u32 keys[4];
    for (int i = 0; i < 4; i++) {

        keys[i] = 0;
        for (int j = 0; j < 32; j++) if (emu->keyboard.isPressed(KeyCode(32 * i + j))) keys[i] |= 1u << j;
    }
    return keys;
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

// Returns the contents of a file (see exportDisk)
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
    return guarded([&] { emu->amiga.loadVm(path); });
}

EMSCRIPTEN_KEEPALIVE const char *getLoadError() { return loadError.c_str(); }

EMSCRIPTEN_KEEPALIVE bool powerOff() { return guarded([] { emu->powerOff(); }); }
EMSCRIPTEN_KEEPALIVE bool hardReset() { return guarded([] { emu->hardReset(); }); }
EMSCRIPTEN_KEEPALIVE bool softReset() { return guarded([] { emu->softReset(); }); }

// Describes the state of the machine. The first numbers are the power state,
// the pause state, the warp state, the power LED, the frequency in MHz, the
// refresh rate, the CPU load, the fill level of the audio buffer, the progress
// of loadVm(), and the modified hard drives (one bit for each). For each drive, they are followed by the connection
// state, the presence of a disk, the modification flag, the write protection
// flag, the motor, the write state, and the track.
EMSCRIPTEN_KEEPALIVE const double *getStatus()
{
    static double status[10 + 4 * 7];
    static double mhz = 0, then = 0;
    static i64 clock = 0;

    // Update the frequency every 16 frames of a 60 Hz display, as in the desktop apps
    if (auto now = emscripten_get_now(); now - then >= 16 * 1000 / 60.0) {

        auto cycles = emu->cpu.getInfo().clock;
        bool restored = clockHasJumped.exchange(false);
        if (!restored && cycles >= clock) mhz = 0.5 * mhz + 0.5 * double(cycles - clock) / (1000 * (now - then));
        then = now;
        clock = cycles;

        // The core only reports changes of the power LED, but not its state in a snapshot
        if (restored && emu->isPoweredOn()) powerLed = emu->ciaA.getInfo().portA.port & 2 ? 1 : 2;
    }

    auto metrics = emu->getMetrics();
    double *p = status;
    *p++ = emu->isPoweredOn();
    *p++ = emu->isPaused();
    *p++ = emu->isWarping();
    *p++ = powerLed;
    *p++ = mhz;
    *p++ = metrics.fps;
    *p++ = metrics.cpuLoad;
    *p++ = emu->audioPort.getMetrics().fillLevel;
    *p++ = loadState;

    int modified = 0;
    for (int i = 0; i < 4; i++) if (hardDrive(i).getFlag(DiskFlags::MODIFIED)) modified |= 1 << i;
    *p++ = modified;

    for (int i = 0; i < 4; i++) {

        auto info = drive(i).getInfo();
        *p++ = info.isConnected;
        *p++ = info.hasDisk;
        *p++ = info.hasModifiedDisk;
        *p++ = info.hasProtectedDisk;
        *p++ = info.motor;
        *p++ = info.writing;
        *p++ = info.head.cylinder;
    }
    return status;
}


//
// Disks
//

EMSCRIPTEN_KEEPALIVE bool connectDrive(int nr)
{
    return guarded([&] { emu->set(Opt::DRIVE_CONNECT, true, nr); });
}

// Inserts a disk. The type is derived from the name and the contents of the file.
EMSCRIPTEN_KEEPALIVE bool insertDisk(int nr, const char *name, const u8 *data, int size)
{
    // Only use the last part of the name, and create the file in the browser's memory
    auto path = std::filesystem::path("/tmp") / std::filesystem::path(name).filename();

    bool ok = guarded([&] {

        std::ofstream(path, std::ios::binary).write((const char *)data, size);
        drive(nr).insert(path, false);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return ok;
}

EMSCRIPTEN_KEEPALIVE int getInsertions(int nr) { return insertions[nr]; }
EMSCRIPTEN_KEEPALIVE bool ejectDisk(int nr) { return guarded([&] { drive(nr).ejectDisk(); }); }

EMSCRIPTEN_KEEPALIVE bool protectDisk(int nr, bool on)
{
    return guarded([&] { drive(nr).setFlag(DiskFlags::PROTECTED, on); });
}

// Returns the disk as an ADF and stores the size. The caller frees the memory.
EMSCRIPTEN_KEEPALIVE u8 *exportDisk(int nr, int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path path = "/tmp/export.adf";

    guarded([&] {

        drive(nr).writeToFile(path);
        result = fileToBuffer(path, size);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}

// Returns a hard drive as an HDF (see exportDisk)
EMSCRIPTEN_KEEPALIVE u8 *exportHardDrive(int nr, int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path path = "/tmp/export.hdf";

    guarded([&] {

        hardDrive(nr).writeToFile(path);
        result = fileToBuffer(path, size);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}

// Tells the emulator that the current contents of a disk have been saved
EMSCRIPTEN_KEEPALIVE bool markAsSaved(int nr, bool hd)
{
    return guarded([&] {
        hd ? hardDrive(nr).setFlag(DiskFlags::MODIFIED, false) : drive(nr).setFlag(DiskFlags::MODIFIED, false);
    });
}


//
// Snapshots
//

static void checkMemory(usize size1, usize size2)
{
    if (!canAllocate(size1, size2)) throw std::runtime_error("There is not enough memory for a snapshot of this machine.");
}

// Saves a snapshot and a screenshot into the RVM, where the page can fetch them with
// readFile(). The emulator thread does the work. The progress is returned by getSnapshotState().
EMSCRIPTEN_KEEPALIVE bool takeSnapshot()
{
    return guarded([&] {

        // The memory of the machine, and a generous estimate for everything else
        i64 size = 16 * 1024 * 1024;
        for (auto opt : { Opt::MEM_CHIP_RAM, Opt::MEM_SLOW_RAM, Opt::MEM_FAST_RAM, Opt::MEM_MOBO_RAM, Opt::MEM_Z3_RAM }) {
            size += emu->get(opt) * 1024;
        }
        for (int i = 0; i < 4; i++) {
            if (hardDrive(i).getInfo().hasDisk) size += std::min(i64(hardDrive(i).getTraits().bytes), i64(hdrSnapshotLimit) * 1024 * 1024);
        }

        // The buffer for the compressed snapshot is larger than the snapshot
        checkMemory(usize(size), usize(size + size / 2));

        snapshotState = 0;
        emu->amiga.saveSnapshotAsync(utl::Compressor::LZ4);
    });
}

// Restores a snapshot that has been stored with writeFile() (see takeSnapshot)
EMSCRIPTEN_KEEPALIVE bool restoreSnapshot(const char *path)
{
    return guarded([&] {

        // The header contains a picture, which makes it too large for the stack
        auto header = std::make_unique<SnapshotHeader>();
        std::ifstream file(path, std::ios::binary);
        if (!file.read((char *)header.get(), sizeof(SnapshotHeader)) || memcmp(header->magic, "VASNAP", 6) || header->rawSize < 0) {
            throw std::runtime_error("The snapshot is damaged.");
        }
        checkMemory(usize(header->rawSize), usize(header->rawSize));

        snapshotState = 0;
        emu->amiga.loadSnapshotAsync(std::filesystem::path(path));
    });
}

EMSCRIPTEN_KEEPALIVE int getSnapshotState() { return snapshotState; }
EMSCRIPTEN_KEEPALIVE const char *getSnapshotError() { return snapshotError.c_str(); }


//
// Settings
//

// Returns the value of an option, such as "MEM.CHIP_RAM"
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
        auto assign = [&](i64 value) { id < 0 ? emu->set(opt, value) : emu->set(opt, value, id); };

        // The core doesn't report missing memory. Check it for the largest option.
        if (opt == Opt::MEM_Z3_RAM) {

            auto old = emu->get(opt);
            assign(0);
            if (!canAllocate(usize(value) * 1024 + 8 * 1024 * 1024)) { assign(old); throw std::runtime_error("There is not enough memory."); }
        }
        assign(i64(value));
    });
}

// Returns the factory setting of an option
EMSCRIPTEN_KEEPALIVE double getDefault(const char *name, int id)
{
    double result = 0;
    guarded([&] { result = double(VAmiga::defaults.getFallback(utl::parseEnum<Opt, OptEnum>(name), id)); });
    return result;
}

// Configures the hardware as in the given model. The core installs the Rom the model was
// shipped with, or removes the current one if none was found by scanRoms().
EMSCRIPTEN_KEEPALIVE bool setModel(int model)
{
    return guarded([&] {

        // The preset sets PAL
        auto format = emu->get(Opt::AMIGA_VIDEO_FORMAT);
        emu->set(ModelPreset(model));
        emu->set(Opt::AMIGA_VIDEO_FORMAT, format);
    });
}

// Returns the model that fits the current settings, or -1
EMSCRIPTEN_KEEPALIVE int getModel()
{
    int result = -1;
    guarded([&] {

        auto matches = [](const auto &item) {

            auto &[option, value, id] = item;

            // The video format is not a part of the model, and this address depends on the installed Rom
            if (option == Opt::AMIGA_VIDEO_FORMAT || option == Opt::MEM_EXT_START) return true;

            // Options for all components are checked for the first component
            return emu->get(option, id < 0 ? 0 : id) == value;
        };
        for (long i = 0; i <= ModelPresetEnum::maxVal && result < 0; i++) {
            if (std::ranges::all_of(VAmiga::presetOptions(ModelPreset(i)), matches)) result = int(i);
        }
    });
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
// Roms (ext is true for the extension Rom)
//

// Describes the installed Rom, one item per line. The first item is empty if there is none.
EMSCRIPTEN_KEEPALIVE const char *getRomInfo(bool ext)
{
    static std::string text;
    auto traits = ext ? emu->mem.getExtTraits() : emu->mem.getRomTraits();
    auto str = [](const char *s) { return s ? s : ""; };

    text = std::format("{}\n{}\n{}\n{}\n{}\n{}",
                       traits.crc ? std::format("{:08X}", traits.crc) : "",
                       str(traits.title), str(traits.revision), retro::vault::RomDateToString(traits.released),
                       retro::vault::RomVendorEnum::key(traits.vendor),
                       retro::vault::RomTypeEnum::key(traits.type));
    return text.c_str();
}

EMSCRIPTEN_KEEPALIVE bool deleteRom(bool ext)
{
    return guarded([&] { ext ? emu->mem.deleteExt() : emu->mem.deleteRom(); });
}

// Returns the contents of a Rom (see exportDisk)
EMSCRIPTEN_KEEPALIVE u8 *exportRom(bool ext, int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path path = "/tmp/export.rom";

    guarded([&] {

        ext ? emu->mem.saveExt(path) : emu->mem.saveRom(path);
        result = fileToBuffer(path, size);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}

// Looks for Roms that have been stored with writeFile(). They are used by setModel().
EMSCRIPTEN_KEEPALIVE bool scanRoms(const char *folder)
{
    return guarded([&] {

        auto &manager = retro::vault::RomManager::shared();
        manager.addFolder(folder);
        manager.scanFolders();
    });
}


//
// Mouse and joystick (port is 0 or 1)
//

EMSCRIPTEN_KEEPALIVE void moveMouse(int port, double dx, double dy)
{
    guarded([&] { (port ? emu->controlPort2 : emu->controlPort1).mouse.setDxDy(dx, dy); });
}

EMSCRIPTEN_KEEPALIVE void triggerMouse(int port, int action)
{
    guarded([&] { (port ? emu->controlPort2 : emu->controlPort1).mouse.trigger(GamePadAction(action)); });
}

EMSCRIPTEN_KEEPALIVE void triggerJoystick(int port, int action)
{
    guarded([&] { (port ? emu->controlPort2 : emu->controlPort1).joystick.trigger(GamePadAction(action)); });
}


//
// Inspectors (see src/amiga/inspector.svelte.ts). Numbers are formatted as in DasmNumbers. Tables are returned as text
// with one row per line, whose cells are separated by the character 31. They are valid until the next call.
//

// Suspends the emulator as long as the object exists. This is faster than doing it for each row of a table.
struct Suspended {
    Suspended() { emu->suspend(); }
    ~Suspended() { emu->resume(); }
};

// Called when the first inspector is opened and the last one is closed. While the machine runs, the emulator thread
// records the state of all components, because reading them directly is only safe if it is paused.
EMSCRIPTEN_KEEPALIVE void setInspecting(bool value)
{
    guarded([&] { emu->amiga.setAutoInspectionMaskAsync(value ? ~u64(0) : 0); });
}

// Determines if the CPU records the executed instructions
EMSCRIPTEN_KEEPALIVE void setTracing(bool value)
{
    guarded([&] { value ? emu->trackOnAsync(0) : emu->trackOffAsync(0); });
}

// Only possible if the machine is paused. It runs for a moment until the destination is reached (0 = the next
// instruction, 1 = the same, but without entering subroutines, 3 = the next line, 4 = the next frame).
EMSCRIPTEN_KEEPALIVE bool step(int kind)
{
    return guarded([&] {
        switch (kind) {
            case 0:  emu->stepInto(); break;
            case 1:  emu->stepOver(); break;
            case 3:  emu->finishLine(); break;
            case 4:  emu->finishFrame(); break;
            default: break;
        }
    });
}

EMSCRIPTEN_KEEPALIVE bool isPaused() { return emu->isPaused(); }

// Returns the frame, the line, and the cycle, followed by the trap that pauses the machine at a certain
// position (1 = switched on, 0 = switched off, -1 = missing), its line, and its cycle
EMSCRIPTEN_KEEPALIVE const double *getBeam()
{
    static double result[6];
    guarded([] {

        const auto info = emu->isPaused() ? emu->amiga.getInfo() : emu->amiga.getCachedInfo();
        auto trap = emu->agnus.beamtraps.guardNr(0);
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

// Switches the trap on or off and moves it. Positions that don't exist are ignored, because the core accepts all of them.
EMSCRIPTEN_KEEPALIVE void setBeamTrap(bool enabled, int line, int cycle)
{
    guarded([&] {

        if (line < 0 || line >= PAL::VPOS_CNT || cycle < 0 || cycle >= PAL::HPOS_CNT) return;
        auto &traps = emu->agnus.beamtraps;
        auto addr = u32(line << 16 | cycle);
        auto trap = traps.guardNr(0);
        if (!trap) { if (enabled) traps.setAt(addr); return; }
        if (trap->enabled != enabled) enabled ? traps.enable(0) : traps.disable(0);
        if (trap->addr != addr) traps.moveTo(0, addr);
    });
}

// Returns the address of the current instruction, D0 - D7, A0 - A7, USP, ISP, MSP, VBR, IRD, IRC, the status register,
// the interrupt level, the function code, SFC, DFC, CACR, CAAR, and whether the CPU is halted
EMSCRIPTEN_KEEPALIVE const double *getCpu()
{
    static double result[31];
    guarded([] {

        const auto info = emu->isPaused() ? emu->cpu.getInfo() : emu->cpu.getCachedInfo();
        double *p = result;
        *p++ = info.pc0;
        for (auto value : info.d) *p++ = value;
        for (auto value : info.a) *p++ = value;
        for (auto value : { info.usp, info.isp, info.msp, info.vbr }) *p++ = value;
        for (auto value : { info.ird, info.irc, info.sr }) *p++ = value;
        for (auto value : { info.ipl, info.fc, info.sfc, info.dfc, info.cacr, info.caar }) *p++ = value;
        *p++ = info.halt;
    });
    return result;
}

// Disassembles the memory. The cells are the address as a number, the breakpoint (0 = none, 1 = enabled, 2 = disabled),
// the words, and the instruction.
EMSCRIPTEN_KEEPALIVE const char *getCode(double start, int count, int numbers)
{
    static std::string text;
    text.clear();
    guarded([&] {

        Suspended suspended;
        auto &dbg = emu->cpu.debugger;
        auto format = DasmNumbers(numbers);
        u32 addr = u32(start);

        for (int i = 0; i < count; i++) {

            isize length = 0;
            auto instr = dbg.disassemble(addr, "%i", &length, format);
            auto guard = emu->cpu.breakpoints.guardAt(addr);
            text += std::format("{}\x1f{}\x1f{}\x1f{}\n", addr, !guard ? 0 : guard->enabled ? 1 : 2,
                                dbg.disassemble(addr, "%b", nullptr, format), instr);
            addr += u32(std::max(length, isize(2)));
        }
    });
    return text.c_str();
}

// Returns the recorded instructions. The cells are the address as a hexadecimal number, the flags, and the instruction.
EMSCRIPTEN_KEEPALIVE const char *getTrace(int numbers)
{
    static std::string text;
    text.clear();
    guarded([&] {

        Suspended suspended;
        auto &dbg = emu->cpu.debugger;
        for (isize i = 0, count = dbg.loggedInstructions(); i < count; i++) {

            text += std::format("{}\x1f{}\x1f{}\n", dbg.disassembleRecorded(i, "%p", nullptr, DasmNumbers::HEX),
                                dbg.disassembleRecorded(i, "%f"), dbg.disassembleRecorded(i, "%i", nullptr, DasmNumbers(numbers)));
        }
    });
    return text.c_str();
}

EMSCRIPTEN_KEEPALIVE void clearTrace() { guarded([] { emu->cpu.debugger.clearLog(); }); }

// Returns the types of the 256 banks (see MemSrc), followed by the sizes of Chip Ram, Slow Ram, Fast Ram, Rom, Wom, and
// the extension Rom in KB. The source is 0 for the memory the CPU can see and 1 for the one Agnus can see.
EMSCRIPTEN_KEEPALIVE const double *getMemory(int source)
{
    static double result[262];
    guarded([&] {

        const auto info = emu->isPaused() ? emu->mem.getInfo() : emu->mem.getCachedInfo();
        const auto &config = emu->mem.getConfig();
        double *p = result;
        for (auto type : source ? info.agnusMemSrc : info.cpuMemSrc) *p++ = double(type);
        for (auto size : { config.chipSize, config.slowSize, config.fastSize, config.romSize, config.womSize, config.extSize }) *p++ = size / 1024;
    });
    return result;
}

// Returns rows with a certain number of bytes. The cells are the numbers and the characters.
EMSCRIPTEN_KEEPALIVE const char *getBytes(int source, int start, int rows, int count, bool decimal)
{
    static std::string text;
    text.clear();
    guarded([&] {

        Suspended suspended;
        auto &dbg = emu->mem.debugger;
        auto accessor = source ? Accessor::AGNUS : Accessor::CPU;
        for (int i = 0, addr = start; i < rows && addr < 0x1000000; i++, addr += count) {

            for (int j = 0; j < count; j++) {
                auto value = dbg.spypeek8(accessor, u32(addr + j));
                text += decimal ? std::format("{:03} ", value) : std::format("{:02X} ", value);
            }
            text += "\x1f" + dbg.ascDump(accessor, u32(addr), count) + "\n";
        }
    });
    return text.c_str();
}

// Returns the state of a CIA. For both ports: pins, register, and direction. For both timers: counter, latch, running,
// toggle, output on port B, and one-shot. The interrupt mask, the pending interrupts, and the interrupt line. The time
// of day, its latch, the alarm, and if it is enabled. The shift and data registers, the idle cycles, and the activity.
EMSCRIPTEN_KEEPALIVE const double *getCia(int nr)
{
    static double result[29];
    guarded([&] {

        auto &cia = nr ? emu->ciaB : emu->ciaA;
        const auto info = emu->isPaused() ? cia.getInfo() : cia.getCachedInfo();
        const auto metrics = emu->isPaused() ? cia.getMetrics() : cia.getCachedMetrics();
        double *p = result;
        for (auto &port : { info.portA, info.portB }) { *p++ = port.port; *p++ = port.reg; *p++ = port.dir; }
        for (auto &timer : { info.timerA, info.timerB }) {
            *p++ = timer.count; *p++ = timer.latch; *p++ = timer.running; *p++ = timer.toggle; *p++ = timer.pbout; *p++ = timer.oneShot;
        }
        *p++ = info.imr;
        *p++ = info.icr;
        *p++ = info.irq;
        for (auto &value : { info.tod.value, info.tod.latch, info.tod.alarm }) *p++ = double(value);
        *p++ = info.todIrqEnable;
        *p++ = info.ssr;
        *p++ = info.sdr;
        *p++ = double(metrics.idleCycles);
        *p++ = 1 - metrics.idlePercentage;
    });
    return result;
}

// Returns the state of Agnus, which begins with the registers. They are followed by the pointers of the bitplanes, sprites,
// Blitter channels, and audio channels, the latched audio pointers, the ones of the Copper and the disk controller, the
// Blitter slowdown signal, and the number of bitplanes. See readAgnus in src/amiga/inspector.svelte.ts for the order.
EMSCRIPTEN_KEEPALIVE const double *getAgnus()
{
    static double result[49];
    guarded([] {

        const auto info = emu->isPaused() ? emu->agnus.getInfo() : emu->agnus.getCachedInfo();
        const auto denise = emu->isPaused() ? emu->denise.getInfo() : emu->denise.getCachedInfo();
        double *p = result;
        *p++ = double(info.vpos);
        *p++ = double(info.hpos);
        for (auto value : { info.dmacon, info.bplcon0, info.fmode, info.diwhigh, info.ddfstrt, info.ddfstop, info.diwstrt, info.diwstop }) *p++ = value;
        for (auto value : { info.bpl1mod, info.bpl2mod, info.bltamod, info.bltbmod, info.bltcmod, info.bltdmod, info.bltcon0 }) *p++ = value;
        for (auto value : info.bplpt) *p++ = value;
        for (auto value : info.sprpt) *p++ = value;
        for (auto value : info.bltpt) *p++ = value;
        for (auto value : info.audpt) *p++ = value;
        for (auto value : info.audlc) *p++ = value;
        *p++ = info.coppc0;
        *p++ = info.dskpt;
        *p++ = info.bls;
        *p++ = denise.bpu;
    });
    return result;
}

// Returns the state of Denise: the registers, the display window, all colors, the readable color registers, the registers
// of the sprites and if they are armed, and details about one of them. See readDenise in src/amiga/inspector.svelte.ts.
EMSCRIPTEN_KEEPALIVE const double *getDenise(int sprite)
{
    static double result[223];
    guarded([&] {

        const auto info = emu->isPaused() ? emu->denise.getInfo() : emu->denise.getCachedInfo();
        const auto &spr = info.sprite[sprite & 7];
        double *p = result;
        for (auto value : { info.bplcon0, info.bplcon1, info.bplcon2, info.bplcon3, info.bplcon4 }) *p++ = value;
        *p++ = info.bpu;
        for (auto value : { info.diwstrt, info.diwstop, info.diwhigh }) *p++ = value;
        for (auto value : { info.viewport.hstrt, info.viewport.hstop, info.viewport.vstrt, info.viewport.vstop }) *p++ = double(value);
        for (auto value : { info.clxdat, info.clxcon, info.clxcon2 }) *p++ = value;
        for (auto value : info.colorReg) *p++ = value;
        for (auto value : info.colorRegPeek) *p++ = value;
        for (int i = 0; i < 8; i++) {
            for (auto value : { info.sprdata[i], info.sprdatb[i], info.sprpos[i], info.sprctl[i] }) *p++ = value;
            *p++ = info.sprite[i].height != 0;
        }
        for (auto value : { spr.hstrt, spr.vstrt, spr.vstop }) *p++ = double(value);
        *p++ = spr.attach;
        for (int i = 1; i < 4; i++) *p++ = spr.colors[(sprite & 6) * 2 + i];     // Two sprites share three colors
    });
    return result;
}

// Returns the number of lines of a sprite, followed by the lines. Each one consists of both data registers. The sprites
// are only recorded while the inspector is open, because this happens in track mode.
EMSCRIPTEN_KEEPALIVE const u32 *getSpriteData(int nr)
{
    static u32 result[1 + VPOS_CNT];
    result[0] = 0;
    guarded([&] {

        Suspended suspended;
        const auto sprite = emu->denise.getInfo().sprite[nr & 7];
        if (!sprite.data) return;
        auto lines = std::clamp(sprite.height - 1, isize(0), isize(VPOS_CNT));      // The last line switches the sprite off
        for (isize i = 0; i < lines; i++) result[i + 1] = u32(sprite.data[i]);
        result[0] = u32(lines);
    });
    return result;
}

// Returns the state of Paula: INTENA, INTREQ, and ADKCON. The disk controller: drive, state (see DriveDmaState), DSKLEN,
// DSKBYTR, DSKSYNC, and the number of bytes in the FIFO, followed by six bytes. For each audio channel: length, period,
// volume, data, and the state of the state machine.
EMSCRIPTEN_KEEPALIVE const double *getPaula()
{
    static double result[35];
    guarded([] {

        auto &paula = emu->paula;
        const auto info = emu->isPaused() ? paula.getInfo() : paula.getCachedInfo();
        const auto disk = emu->isPaused() ? paula.diskController.getInfo() : paula.diskController.getCachedInfo();
        double *p = result;
        for (auto value : { info.intena, info.intreq, info.adkcon }) *p++ = value;
        *p++ = double(disk.selectedDrive);
        *p++ = double(disk.state);
        for (auto value : { disk.dsklen, disk.dskbytr, disk.dsksync }) *p++ = value;
        *p++ = disk.fifoCount;
        for (auto value : disk.fifo) *p++ = value;
        for (auto *channel : { &paula.audioChannel0, &paula.audioChannel1, &paula.audioChannel2, &paula.audioChannel3 }) {
            const auto audio = emu->isPaused() ? channel->getInfo() : channel->getCachedInfo();
            for (auto value : { audio.audlenLatch, audio.audperLatch, audio.audvolLatch, audio.auddat }) *p++ = value;
            *p++ = double(audio.state);
        }
    });
    return result;
}

// Returns the state of the Copper: the program counter, both location registers, the instruction words, and the danger bit,
// followed by the start and the end of both lists. The lists are only recorded while the inspector is open (track mode).
EMSCRIPTEN_KEEPALIVE const double *getCopper()
{
    static double result[10];
    guarded([] {

        const auto info = emu->isPaused() ? emu->agnus.copper.getInfo() : emu->agnus.copper.getCachedInfo();
        double *p = result;
        for (auto value : { info.coppc0, info.cop1lc, info.cop2lc, u32(info.cop1ins), u32(info.cop2ins), u32(info.cdang) }) *p++ = value;
        for (auto value : { info.copList1Start, info.copList1End, info.copList2Start, info.copList2End }) *p++ = value;
    });
    return result;
}

// Disassembles Copper instructions. The cells are the address, the breakpoint (see getCode), 1 if the instruction is illegal,
// and the instruction.
EMSCRIPTEN_KEEPALIVE const char *getCopperList(double start, int count, bool symbolic, int numbers)
{
    static std::string text;
    text.clear();
    guarded([&] {

        Suspended suspended;
        auto &copper = emu->agnus.copper;
        u32 addr = u32(start);
        for (int i = 0; i < count; i++, addr += 4) {

            auto guard = copper.breakpoints.guardAt(addr);
            text += std::format("{}\x1f{}\x1f{}\x1f{}\n", addr, !guard ? 0 : guard->enabled ? 1 : 2, int(copper.isIllegalInstr(addr)),
                                copper.disassemble(addr, symbolic, DasmNumbers(numbers)));
        }
    });
    return text.c_str();
}

// Returns the state of the Blitter. See readBlitter in src/amiga/inspector.svelte.ts for the order.
EMSCRIPTEN_KEEPALIVE const double *getBlitter()
{
    static double result[24];
    guarded([] {

        const auto info = emu->isPaused() ? emu->agnus.blitter.getInfo() : emu->agnus.blitter.getCachedInfo();
        double *p = result;
        for (auto value : { info.bltcon0, info.bltcon1, info.ash, info.bsh }) *p++ = value;
        for (auto value : { info.ahold, info.aold, info.anew, info.bhold, info.bold, info.bnew, info.chold, info.dhold }) *p++ = value;
        for (auto value : { info.bltafwm, info.bltalwm, info.barrelAin, info.barrelAout, info.barrelBin, info.barrelBout, info.fillIn, info.fillOut }) *p++ = value;
        for (auto value : { info.bbusy, info.bzero, info.firstWord, info.lastWord }) *p++ = value;
    });
    return result;
}

// Returns the state of the ports: POTGO and POTGOR, JOYxDAT, POTxDAT, and the mouse signals of both control ports, SERPER,
// the baud rate, the registers of the UART, and the lines of the serial port.
EMSCRIPTEN_KEEPALIVE const double *getPorts()
{
    static double result[27];
    guarded([] {

        const bool paused = emu->isPaused();
        const auto port1 = paused ? emu->controlPort1.getInfo() : emu->controlPort1.getCachedInfo();
        const auto port2 = paused ? emu->controlPort2.getInfo() : emu->controlPort2.getCachedInfo();
        const auto uart = paused ? emu->paula.uart.getInfo() : emu->paula.uart.getCachedInfo();
        const auto serial = paused ? emu->serialPort.getInfo() : emu->serialPort.getCachedInfo();
        double *p = result;
        *p++ = port1.potgo;
        *p++ = port1.potgor;
        for (auto &port : { port1, port2 }) { *p++ = port.joydat; *p++ = port.potdat; *p++ = port.m0v; *p++ = port.m1v; *p++ = port.m0h; *p++ = port.m1h; }
        *p++ = uart.serper;
        *p++ = double(uart.baudRate);
        for (auto value : { uart.receiveShiftReg, uart.receiveBuffer, uart.transmitShiftReg, uart.transmitBuffer }) *p++ = value;
        for (auto value : { serial.txd, serial.rxd, serial.rts, serial.cts, serial.dsr, serial.cd, serial.dtr }) *p++ = value;
    });
    return result;
}

// Returns the characters that were sent or received by the serial port since the last call
EMSCRIPTEN_KEEPALIVE const char *readSerial(bool incoming)
{
    static std::string text;
    text.clear();
    guarded([&] {
        auto &port = emu->serialPort;
        for (int c; (c = incoming ? port.readIncomingPrintableByte() : port.readOutgoingPrintableByte()) != -1; ) text += char(c);
    });
    return text.c_str();
}

// Returns the clocks of the CPU, Agnus, and both CIAs in the first row, each one in master cycles and in its own cycles. The
// others describe the event slots: name, event, trigger cycle, frame (relative to the current one), line, cycle, and the time
// until the event is due. If nothing is pending, the last five cells are missing.
EMSCRIPTEN_KEEPALIVE const char *getEvents()
{
    static std::string text;
    text.clear();
    guarded([] {

        const auto info = emu->isPaused() ? emu->agnus.getInfo() : emu->agnus.getCachedInfo();
        const auto &clock = info.eventInfo;
        text = std::format("{}\x1f{}\x1f{}\x1f{}\x1f{}\x1f{}\x1f{}\x1f{}\n", clock.cpuClock, clock.cpuCycles, clock.dmaClock, clock.dmaClock / 8,
                           clock.ciaAClock, clock.ciaAClock / 40, clock.ciaBClock, clock.ciaBClock / 40);
        for (long i = 0; i < SLOT_COUNT; i++) {

            auto &slot = info.slotInfo[i];
            text += std::format("{}\x1f{}", EventSlotEnum::key(EventSlot(i)), slot.eventName ? slot.eventName : "");
            if (slot.trigger != INT64_MAX) {     // Nothing is pending
                text += std::format("\x1f{}\x1f{}\x1f{}\x1f{}\x1f{}", slot.trigger, slot.frameRel, slot.vpos, slot.hpos, slot.triggerRel);
            }
            text += '\n';
        }
    });
    return text.c_str();
}

// The samples of the logic analyzer that are shown, beginning with the oldest one
static std::vector<LogicAnalyzerSample> samples;

// Returns the state of the logic analyzer: if it is connected, its probes, their addresses, and the number of samples. They
// are followed by the latest samples. See readLogic in src/amiga/inspector.svelte.ts for the order.
EMSCRIPTEN_KEEPALIVE const double *getLogic(int count)
{
    static std::vector<double> result;
    result.clear();
    guarded([&] {

        Suspended suspended;
        auto &analyzer = emu->agnus.logicAnalyzer;
        const auto config = analyzer.getConfig();
        samples.clear();
        for (isize i = std::min(isize(count), analyzer.getTraceCount()) - 1; i >= 0; i--) samples.push_back(analyzer.getTraceSample(i));

        auto put = [](auto... values) { (result.push_back(double(values)), ...); };
        put(config.connect);
        for (auto probe : config.channel) put(probe);
        for (auto addr : config.addr) put(addr);
        put(samples.size());
        for (auto &s : samples) {
            put(s.frame, s.vpos, s.hpos, s.owner, s.addrBus, s.dataBus);
            for (auto value : s.values) put(value);
        }
    });
    if (result.size() < 10) result.assign(10, 0);
    return result.data();
}

// Names a register or a memory area
static const char *symbolize(u32 addr)
{
    auto &debugger = emu->mem.debugger;
    switch (debugger.getMemSrc(Accessor::CPU, addr)) {

        case MemSrc::CHIP:
        case MemSrc::CHIP_MIRROR:       return "CHIP";
        case MemSrc::SLOW:
        case MemSrc::SLOW_MIRROR:       return "SLOW";
        case MemSrc::FAST:              return "FAST";
        case MemSrc::MOBO:
        case MemSrc::MOBO_REGS:         return "MOBO";
        case MemSrc::CIA:
        case MemSrc::CIA_MIRROR:        return "CIA";
        case MemSrc::RTC:               return "RTC";
        case MemSrc::ZOR2_AUTOCONF:
        case MemSrc::ZOR3_AUTOCONF:     return "ACONF";
        case MemSrc::ZOR2:
        case MemSrc::ZOR3:              return "ZORRO";
        case MemSrc::SDMAC:             return "SDMAC";
        case MemSrc::IDE:               return "IDE";
        case MemSrc::GAYLE:             return "GAYLE";
        case MemSrc::AKIKO:             return "AKIKO";
        case MemSrc::ROM:
        case MemSrc::ROM_MIRROR:
        case MemSrc::EXT:               return "ROM";
        case MemSrc::WOM:               return "WOM";
        case MemSrc::CUSTOM:
        case MemSrc::CUSTOM_MIRROR:     return debugger.regName(addr);
        default:                        return "-";
    }
}

// Returns the names of the registers or memory areas that have been accessed. Has to be called after getLogic().
EMSCRIPTEN_KEEPALIVE const char *getSymbols()
{
    static std::string text;
    text.clear();
    guarded([] {
        Suspended suspended;
        for (auto &s : samples) text += std::format("{}\n", symbolize(s.addrBus));
    });
    return text.c_str();
}

// Returns the settings of the XRay view: mode, overlay, its style and opacity, the DMA channels, the layers, and the colors
EMSCRIPTEN_KEEPALIVE const double *getXray()
{
    static double result[13 + XRAY_COLOR_COUNT];
    guarded([] {

        const auto config = emu->agnus.xray.getConfig();
        double *p = result;
        *p++ = double(config.mode);
        *p++ = config.overlay;
        *p++ = double(config.displayMode);
        *p++ = config.opacity;
        for (auto channel : config.visualize) *p++ = channel;
        *p++ = emu->denise.getConfig().hiddenLayers;
        for (auto color : config.debugColor) *p++ = color >> 8;
    });
    return result;
}

// The CPU has breakpoints (0) and watchpoints (1), the Copper only has breakpoints (2)
static GuardsAPI &guards(int list) { return list == 2 ? emu->agnus.copper.breakpoints : list == 1 ? emu->cpu.watchpoints : emu->cpu.breakpoints; }

// Returns a list of breakpoints or watchpoints. The cells are the address and 1 if it is enabled.
EMSCRIPTEN_KEEPALIVE const char *getGuards(int list)
{
    static std::string text;
    text.clear();
    guarded([&] {
        for (isize i = 0; auto guard = guards(list).guardNr(i); i++) text += std::format("{}\x1f{}\n", guard->addr, int(guard->enabled));
    });
    return text.c_str();
}

// These functions fail if the address is already in use
EMSCRIPTEN_KEEPALIVE bool addGuard(int list, double addr) { return guarded([&] { guards(list).setAt(u32(addr)); }); }
EMSCRIPTEN_KEEPALIVE bool moveGuard(int list, int nr, double addr) { return guarded([&] { guards(list).moveTo(nr, u32(addr)); }); }
EMSCRIPTEN_KEEPALIVE bool toggleGuard(int list, int nr) { return guarded([&] { guards(list).toggle(nr); }); }
EMSCRIPTEN_KEEPALIVE bool removeGuard(int list, int nr) { return guarded([&] { guards(list).remove(nr); }); }


//
// Video
//

EMSCRIPTEN_KEEPALIVE void setRefreshRate(int hz)
{
    guarded([&] { emu->set(Opt::HOST_REFRESH_RATE, hz); });
}

// Protects the latest picture until unlockTexture() is called
EMSCRIPTEN_KEEPALIVE const u32 *lockTexture()
{
    isize nr; bool lof, prev;

    emu->videoPort.lockTexture();
    auto *result = emu->videoPort.getTexture(&nr, &lof, &prev);

    textureInfo[0] = int(nr);
    textureInfo[1] = lof;
    textureInfo[2] = prev;
    return result;
}

// Describes which part of the texture is used. The first number is 1 for PAL and 0 for NTSC.
// It is followed by the area the running program draws into (left, top, right, bottom).
EMSCRIPTEN_KEEPALIVE const int *getViewport()
{
    static int result[5];
    result[0] = emu->agnus.getTraits().isPAL;
    for (int i = 0; i < 4; i++) result[i + 1] = viewport[i];
    return result;
}

// Returns the picture drawn by the XRay view. Only allowed between lockTexture() and unlockTexture().
EMSCRIPTEN_KEEPALIVE const u32 *getXrayTexture() { return emu->videoPort.getXrayTexture(); }

EMSCRIPTEN_KEEPALIVE void unlockTexture() { emu->videoPort.unlockTexture(); }
EMSCRIPTEN_KEEPALIVE const int *getTextureInfo() { return textureInfo; }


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


//
// Statistics
//

EMSCRIPTEN_KEEPALIVE double cpuLoad() { return emu->getMetrics().cpuLoad; }
EMSCRIPTEN_KEEPALIVE int resyncs() { return int(emu->getMetrics().resyncs); }

}
