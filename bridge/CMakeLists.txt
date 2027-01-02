# The versions with and without threads
if(PLAYER)
    set(folder public/player/core)
    set(thread_options -sENVIRONMENT=web)
else()
    set(folder public/core)
    set(thread_options -sENVIRONMENT=web,worker -sDEFAULT_PTHREAD_STACK_SIZE=4MB -sPTHREAD_POOL_SIZE=1)
endif()

# Each emulator becomes a file of its own, which is loaded when it is needed
function(add_emulator name core memory)

    add_executable(${name} ${name}.cpp)
    target_link_libraries(${name} PRIVATE ${core})
    target_link_options(${name} PRIVATE
        -O3 --no-entry -sMODULARIZE -sEXPORT_ES6 -sEXPORT_NAME=createEmulator ${thread_options}
        -sINITIAL_MEMORY=${memory} -sABORTING_MALLOC=0 -sSTACK_SIZE=4MB
        -sEXPORTED_FUNCTIONS=_malloc,_free
        -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAP32,HEAPF32,HEAPF64,UTF8ToString,stringToUTF8,lengthBytesUTF8)

    # Put the result into the folder of the web page
    set_target_properties(${name} PROPERTIES RUNTIME_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/${folder}")

endfunction()

add_emulator(amiga VACore 256MB)
add_emulator(c64 VCCore 128MB)
add_emulator(atari TICore 64MB)
