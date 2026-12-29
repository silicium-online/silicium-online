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
#include <emscripten.h>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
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
    catch (std::exception &e) { lastError = e.what(); }
    catch (...) { lastError = "Unknown error"; }
    fprintf(stderr, "%s\n", lastError.c_str());
    return false;
}

// State of the power LED (0 = off, 1 = dimmed, 2 = on)
static std::atomic<int> powerLed = 0;

// Progress of loadVm() (0 = loading, 1 = done, -1 = failed)
static std::atomic<int> loadState = 0;

// The reason why loadVm() has failed. Written before the state is set.
static std::string loadError;

// Called by the emulator thread
static void onMessage(const void *, Message msg, std::exception_ptr exception)
{
    switch (msg.type) {

        case Msg::WORKSPACE_LOADED:

            loadState = 1;
            break;

        case Msg::RSH_ERROR:

            if (loadState != 0) break;
            loadError = "The setup script of the virtual machine contains an error.";
            try { if (exception) std::rethrow_exception(exception); }
            catch (std::exception &e) { loadError = e.what(); }
            catch (...) { }
            loadState = -1;
            break;

        case Msg::POWER_LED_ON:     powerLed = 2; break;
        case Msg::POWER_LED_DIM:    powerLed = 1; break;
        case Msg::POWER_LED_OFF:    powerLed = 0; break;
        default:                    break;
    }
}

static FloppyDriveAPI &drive(int nr) { return nr ? emu->df1 : emu->df0; }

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

EMSCRIPTEN_KEEPALIVE void shutdown() { stopRuntime(); }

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

EMSCRIPTEN_KEEPALIVE bool loadRom(const u8 *data, int size)
{
    return guarded([&] { emu->mem.loadRom(data, size); });
}

EMSCRIPTEN_KEEPALIVE bool loadExt(const u8 *data, int size)
{
    return guarded([&] { emu->mem.loadExt(data, size); });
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
        (nr ? emu->df1 : emu->df0).insert({ data, size_t(size) }, retro::vault::ImageFormat::ADF, false);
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

// Opens an RVM that has been stored with writeFile(). The emulator thread runs the
// setup script and switches the machine on. The progress is part of getStatus().
EMSCRIPTEN_KEEPALIVE bool loadVm(const char *path)
{
    loadState = 0;
    return guarded([&] { emu->amiga.loadVm(path); });
}

EMSCRIPTEN_KEEPALIVE const char *getLoadError() { return loadError.c_str(); }

EMSCRIPTEN_KEEPALIVE bool powerOff() { return guarded([] { emu->powerOff(); }); }
EMSCRIPTEN_KEEPALIVE bool hardReset() { return guarded([] { emu->hardReset(); }); }
EMSCRIPTEN_KEEPALIVE bool softReset() { return guarded([] { emu->softReset(); }); }

EMSCRIPTEN_KEEPALIVE bool setWarp(bool on)
{
    return guarded([&] { emu->set(Opt::AMIGA_WARP_MODE, i64(on ? Warp::ALWAYS : Warp::NEVER)); });
}

// Describes the state of the machine. The first numbers are the power state,
// the pause state, the warp state, the power LED, the frequency in MHz, the
// refresh rate, the CPU load, the fill level of the audio buffer, and the
// progress of loadVm(). For each drive, they are followed by the connection
// state, the presence of a disk, the modification flag, the write protection
// flag, the motor, the write state, and the track.
EMSCRIPTEN_KEEPALIVE const double *getStatus()
{
    static double status[9 + 2 * 7];
    static double mhz = 0, then = 0;
    static i64 clock = 0;

    // Update the frequency every 16 frames of a 60 Hz display, as in the desktop apps
    if (auto now = emscripten_get_now(); now - then >= 16 * 1000 / 60.0) {

        auto cycles = emu->cpu.getInfo().clock;
        if (cycles >= clock) mhz = 0.5 * mhz + 0.5 * double(cycles - clock) / (1000 * (now - then));
        then = now;
        clock = cycles;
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

    for (int i = 0; i < 2; i++) {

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

        auto length = std::filesystem::file_size(path);
        auto *buffer = (u8 *)malloc(length);
        std::ifstream(path, std::ios::binary).read((char *)buffer, std::streamsize(length));
        *size = int(length);
        result = buffer;
    });

    std::error_code ignored;
    std::filesystem::remove(path, ignored);
    return result;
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
