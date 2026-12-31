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
