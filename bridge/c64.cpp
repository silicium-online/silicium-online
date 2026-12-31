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

#include "VirtualC64.h"
#include "RomFile.h"
#include "G64File.h"
#include "FloppyDisk.h"
#include "utl/io/Parser.h"
#include <algorithm>
#include <emscripten.h>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <format>
#include <fstream>
#include <sstream>
#include <string>

using namespace vc64;

static VirtualC64 *emu = nullptr;

// Audio samples on their way to the browser (the left channel comes first)
static constexpr int audioChunk = 1024;
static float audio[2 * audioChunk];

// The number of the texture returned by lockTexture(). There are no half pictures (see src/emulator/video.ts).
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

// The number of disks that have been inserted into each drive
static std::atomic<int> insertions[2];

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

        case Msg::DISK_INSERT:

            if (!exception) insertions[msg.drive.nr]++;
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

static DriveAPI &drive(int nr) { return nr == 0 ? emu->drive8 : emu->drive9; }
static ControlPortAPI &port(int nr) { return nr == 0 ? emu->controlPort1 : emu->controlPort2; }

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

// Writes a medium into a temporary file and returns its contents
template <class F> static u8 *exportMedium(const std::filesystem::path &path, int *size, F &&write)
{
    u8 *result = nullptr;
    guarded([&] { write(path); result = fileToBuffer(path, size); });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}

/* Stops all threads and lets the browser free the memory. Afterwards, no other function
 * may be called. Emscripten has no such function. Its main thread waits forever for
 * messages from other threads, which keeps the entire memory alive. The wait ends if it
 * is woken up while pthread_self() returns 0, which means that there is no runtime.
 */
EM_JS(void, stopRuntime, (), {
    const self = _pthread_self();
    PThread.terminateAllThreads();
    ABORT = true;
    _pthread_self = () => 0;
    Atomics.notify(HEAP32, self >> 2);
});

extern "C" {

EMSCRIPTEN_KEEPALIVE void closeEmulator() { stopRuntime(); }

EMSCRIPTEN_KEEPALIVE int texWidth() { return int(Tex::width); }
EMSCRIPTEN_KEEPALIVE int texHeight() { return int(Tex::height); }

EMSCRIPTEN_KEEPALIVE bool launch()
{
    return guarded([] {

        emu = new VirtualC64();
        emu->launch(emu, onMessage);     // Without a listener, no messages are sent

        updateFormat = true;

        // The free replacements for the original Roms. There is none for the Rom of the disk drive.
        emu->c64.installOpenRoms();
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
    return guarded([&] { emu->c64.loadVm(path); });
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
// of a cartridge, the connection state of the datasette, the presence of a tape, the play key,
// the motor, and the tape counter. For each drive, the rest contains the connection state, the
// presence of a Rom and a disk, the modification flag, the write protection flag, both LEDs, the
// motor, the write state, and the halftrack.
EMSCRIPTEN_KEEPALIVE const double *getStatus()
{
    static double status[14 + 2 * 10];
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

    *p++ = emu->expansionPort.getCartridgeTraits().type != CartridgeType::NONE;

    auto tape = emu->datasette.getInfo();
    *p++ = double(emu->get(Opt::DAT_CONNECT));
    *p++ = tape.hasTape;
    *p++ = tape.playKey;
    *p++ = tape.motor;
    *p++ = double(tape.counter);

    for (int i = 0; i < 2; i++) {

        auto info = drive(i).getInfo();
        *p++ = drive(i).getConfig().connected;
        *p++ = info.hasRom;
        *p++ = info.hasDisk;
        *p++ = info.hasModifiedDisk;
        *p++ = info.hasProtectedDisk;
        *p++ = info.redLED;
        *p++ = info.greenLED;
        *p++ = info.spinning;
        *p++ = info.writing;
        *p++ = double(info.halftrack);
    }
    return status;
}


//
// Media
//

// Inserts a disk. The type is derived from the name and the contents of the file.
EMSCRIPTEN_KEEPALIVE bool insertDisk(int nr, const char *name, const u8 *data, int size)
{
    return withFile(name, data, size, [&](auto &path) { drive(nr).insert(path, false); });
}

EMSCRIPTEN_KEEPALIVE int getInsertions(int nr) { return insertions[nr]; }
EMSCRIPTEN_KEEPALIVE bool ejectDisk(int nr) { return guarded([&] { drive(nr).ejectDisk(); }); }
EMSCRIPTEN_KEEPALIVE bool toggleProtection(int nr) { return guarded([&] { emu->put(Cmd::DSK_TOGGLE_WP, nr); }); }

// Returns the disk as a D64 file, or as a G64 file, which preserves all of its tracks.
// The emulator has to be paused for the latter.
EMSCRIPTEN_KEEPALIVE u8 *exportDisk(int nr, bool g64, int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path path = g64 ? "/tmp/export.g64" : "/tmp/export.d64";
    guarded([&] {

        auto *disk = drive(nr).disk.get();
        if (g64 && disk) G64File(*disk).writeToFile(path); else drive(nr).save(path);
        result = fileToBuffer(path, size);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}

// Tells the emulator that the current contents of a disk have been saved
EMSCRIPTEN_KEEPALIVE bool markAsSaved(int nr) { return guarded([&] { emu->put(Cmd::DSK_UNMODIFIED, nr); }); }

// Inserts a cartridge and resets the machine
EMSCRIPTEN_KEEPALIVE bool attachCartridge(const char *name, const u8 *data, int size)
{
    return withFile(name, data, size, [](auto &path) { emu->expansionPort.attachCartridge(path); });
}

EMSCRIPTEN_KEEPALIVE bool detachCartridge() { return guarded([] { emu->expansionPort.detachCartridge(); }); }

EMSCRIPTEN_KEEPALIVE bool insertTape(const char *name, const u8 *data, int size)
{
    return withFile(name, data, size, [](auto &path) { emu->datasette.insertTape(path); });
}

EMSCRIPTEN_KEEPALIVE bool playTape() { return guarded([] { emu->put(Cmd::DATASETTE_PLAY); }); }
EMSCRIPTEN_KEEPALIVE bool stopTape() { return guarded([] { emu->put(Cmd::DATASETTE_STOP); }); }
EMSCRIPTEN_KEEPALIVE bool rewindTape() { return guarded([] { emu->put(Cmd::DATASETTE_REWIND); }); }
EMSCRIPTEN_KEEPALIVE bool ejectTape() { return guarded([] { emu->datasette.ejectTape(); }); }

// Returns the cartridge as a CRT file and stores the size. The caller frees the memory.
EMSCRIPTEN_KEEPALIVE u8 *exportCartridge(int *size)
{
    return exportMedium("/tmp/export.crt", size, [](auto &path) { emu->expansionPort.exportCRT(path); });
}

// Returns the tape as a TAP file (see exportCartridge)
EMSCRIPTEN_KEEPALIVE u8 *exportTape(int *size)
{
    return exportMedium("/tmp/export.tap", size, [](auto &path) { emu->datasette.exportTape(path); });
}

// Copies a program (PRG, P00, or T64) into the memory
EMSCRIPTEN_KEEPALIVE bool flash(const char *name, const u8 *data, int size)
{
    return withFile(name, data, size, [](auto &path) { emu->c64.flash(path); });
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
        emu->c64.saveSnapshotAsync(utl::Compressor::LZ4);
    });
}

// Restores a snapshot that has been stored with writeFile() (see takeSnapshot)
EMSCRIPTEN_KEEPALIVE bool restoreSnapshot(const char *path)
{
    return guarded([&] {
        snapshotState = 0;
        emu->c64.loadSnapshotAsync(std::filesystem::path(path));
    });
}

EMSCRIPTEN_KEEPALIVE int getSnapshotState() { return snapshotState; }
EMSCRIPTEN_KEEPALIVE const char *getSnapshotError() { return snapshotError.c_str(); }


//
// Settings
//

// Returns the value of an option, such as "VICII.REVISION"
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
    guarded([&] { result = double(VirtualC64::defaults.getFallback(utl::parseEnum<Opt, OptEnum>(name), id)); });
    return result;
}

// Configures the hardware as in the given model
EMSCRIPTEN_KEEPALIVE bool setModel(int model)
{
    return guarded([&] { emu->set(ModelPreset(model)); });
}

// Returns the model that fits the current settings, or -1
EMSCRIPTEN_KEEPALIVE int getModel()
{
    int result = -1;
    guarded([&] {

        auto matches = [](const auto &item) {

            auto &[option, value, id] = item;
            // Options for all components are checked for the first component
            return emu->get(option, id < 0 ? 0 : id) == value;
        };
        for (long i = 0; i <= ModelPresetEnum::maxVal && result < 0; i++) {
            if (std::ranges::all_of(VirtualC64::presetOptions(ModelPreset(i)), matches)) result = int(i);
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
// Roms (the types are numbered as in RomType)
//

// Installs a Rom. The type is derived from the contents. Returns 0 if this fails.
EMSCRIPTEN_KEEPALIVE int loadRom(const u8 *data, int size)
{
    int result = 0;
    bool ok = withFile("import.rom", data, size, [&](auto &path) {

        auto type = RomFile::romType(path);
        if (!type) throw std::runtime_error("This file is not a Rom of the C64.");
        emu->c64.loadRom(path);
        result = int(*type);
    });
    return ok ? result : 0;
}

EMSCRIPTEN_KEEPALIVE bool installOpenRoms() { return guarded([] { emu->c64.installOpenRoms(); }); }
EMSCRIPTEN_KEEPALIVE bool deleteRom(int type) { return guarded([&] { emu->c64.deleteRom(RomType(type)); }); }

// Describes an installed Rom, one item per line. The first item is empty if there is none.
EMSCRIPTEN_KEEPALIVE const char *getRomInfo(int type)
{
    static std::string text;
    auto traits = emu->c64.getRomTraits(RomType(type));
    auto str = [](const char *s) { return s ? s : ""; };

    text = std::format("{}\n{}\n{}\n{}\n{}",
                       traits.crc ? std::format("{:08X}", traits.crc) : "",
                       str(traits.title), str(traits.revision), retro::vault::RomDateToString(traits.released),
                       retro::vault::RomVendorEnum::key(traits.vendor));
    return text.c_str();
}

// Returns the contents of a Rom
EMSCRIPTEN_KEEPALIVE u8 *exportRom(int type, int *size)
{
    u8 *result = nullptr;
    const std::filesystem::path path = "/tmp/export.rom";
    guarded([&] {

        emu->c64.saveRom(path, RomType(type));
        result = fileToBuffer(path, size);
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
}


//
// Keyboard, mouse, and joystick (nr is 0 or 1)
//

// The keys are numbered as in C64Key.cpp
EMSCRIPTEN_KEEPALIVE void key(int code, bool down)
{
    guarded([&] { down ? emu->keyboard.press(C64Key(isize(code))) : emu->keyboard.release(C64Key(isize(code))); });
}

EMSCRIPTEN_KEEPALIVE void releaseKeys()
{
    guarded([] { emu->keyboard.releaseAll(); });
}

// Returns the keys that are held down (one bit for each of the 66 keys)
EMSCRIPTEN_KEEPALIVE const u32 *getKeys()
{
    static u32 keys[3];
    for (auto &bits : keys) bits = 0;
    for (int i = 0; i < 66; i++) if (emu->keyboard.isPressed(C64Key(isize(i)))) keys[i / 32] |= 1u << (i % 32);
    return keys;
}

// Presses all keys that are needed for a character. Returns false if the C64 doesn't have it.
EMSCRIPTEN_KEEPALIVE bool pressCharacter(int c)
{
    bool result = false;
    guarded([&] {

        if (c < 0 || c > 127) return;
        for (auto &key : C64Key::translate(char(c))) { emu->keyboard.press(key); result = true; }
    });
    return result;
}

// Presses a key for a moment
EMSCRIPTEN_KEEPALIVE void typeKey(int code)
{
    guarded([&] { emu->keyboard.press(C64Key(isize(code)), 0.0, 0.2); });
}

// Types a text, such as "run\n"
EMSCRIPTEN_KEEPALIVE void typeText(const char *text)
{
    guarded([&] { emu->keyboard.autoType(text); });
}

EMSCRIPTEN_KEEPALIVE void moveMouse(int nr, double dx, double dy)
{
    guarded([&] { port(nr).mouse.setDxDy(dx, dy); });
}

EMSCRIPTEN_KEEPALIVE void triggerMouse(int nr, int action)
{
    guarded([&] { port(nr).mouse.trigger(GamePadAction(action)); });
}

EMSCRIPTEN_KEEPALIVE void triggerJoystick(int nr, int action)
{
    guarded([&] { port(nr).joystick.trigger(GamePadAction(action)); });
}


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
    isize nr;

    // The byte order expected by WebGL
    if (updateFormat.exchange(false)) guarded([] { emu->set(Opt::HOST_TEX_FORMAT, i64(TexFormat::ABGR)); });

    emu->videoPort.lockTexture();
    auto *result = emu->videoPort.getTexture(&nr);
    textureInfo[0] = int(nr);
    return result;
}

EMSCRIPTEN_KEEPALIVE void unlockTexture() { emu->videoPort.unlockTexture(); }
EMSCRIPTEN_KEEPALIVE const int *getTextureInfo() { return textureInfo; }

// Returns 1 for PAL and 0 for NTSC
EMSCRIPTEN_KEEPALIVE int isPal() { return emu->vicii.getTraits().pal; }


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
