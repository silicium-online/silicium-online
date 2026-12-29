# Compiles the emulators of Silicium Online to WebAssembly
#
# emcmake cmake -S . -B build -G Ninja && cmake --build build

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

# Threads, and the exception handling that is built into the browsers. All
# parts of the program have to agree on these options.
add_compile_options(-pthread -fwasm-exceptions)
add_link_options(-pthread -fwasm-exceptions)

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
