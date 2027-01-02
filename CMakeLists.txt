# Compiles the emulators of Silicium Online to WebAssembly
#
# emcmake cmake -S . -B build -G Ninja && cmake --build build
#
# Each emulator is built twice. The player is embedded in other web pages, where browsers don't allow threads.
# All object files differ, so this version is built by a second run of CMake, which is started by the first one.

cmake_minimum_required(VERSION 3.20)
project(SiliciumOnline LANGUAGES C CXX)

if(NOT EMSCRIPTEN)
    message(FATAL_ERROR "This project needs Emscripten. Run 'emcmake cmake' instead of 'cmake'.")
endif()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release)
endif()

option(PLAYER "Build the emulators of the player, which run without threads" OFF)

# The exception handling that is built into the browsers, and threads. All
# parts of the program have to agree on these options.
add_compile_options(-fwasm-exceptions)
add_link_options(-fwasm-exceptions)
if(PLAYER)
    add_compile_definitions(CORELIB_THREADS=0)
    set(THREADS_HAVE_PTHREAD_ARG FALSE CACHE BOOL "Keeps FindThreads from adding -pthread")
else()
    add_compile_options(-pthread)
    add_link_options(-pthread)
endif()

# The cores include each other relative to this folder
add_library(CoresInterface INTERFACE)
target_include_directories(CoresInterface INTERFACE cores)

add_subdirectory(cores/utlib)
add_subdirectory(cores/corelib)
add_subdirectory(cores/rvlib)
add_subdirectory(cores/VACore)
add_subdirectory(cores/VCCore)
add_subdirectory(cores/TICore)
set_target_properties(VAHeadless VC64Headless TiaraHeadless TiaraSelfTest PROPERTIES EXCLUDE_FROM_ALL TRUE)

add_subdirectory(bridge)

# The second run, which starts after the first one to keep the computer responsive
if(NOT PLAYER)
    include(ExternalProject)
    ExternalProject_Add(player
        SOURCE_DIR "${CMAKE_SOURCE_DIR}"
        BINARY_DIR "${CMAKE_BINARY_DIR}/player"
        CMAKE_ARGS -DPLAYER=ON -DCMAKE_BUILD_TYPE=${CMAKE_BUILD_TYPE} -DCMAKE_TOOLCHAIN_FILE=${CMAKE_TOOLCHAIN_FILE}
        BUILD_ALWAYS TRUE
        USES_TERMINAL_BUILD TRUE
        INSTALL_COMMAND ""
        DEPENDS amiga c64 atari)
endif()
