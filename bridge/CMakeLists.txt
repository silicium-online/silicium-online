# Each emulator becomes a file of its own, which is loaded when it is needed
add_executable(amiga amiga.cpp)
target_link_libraries(amiga PRIVATE VACore)
target_link_options(amiga PRIVATE
    -O3 --no-entry -sMODULARIZE -sEXPORT_ES6 -sEXPORT_NAME=createAmiga -sENVIRONMENT=web,worker
    -sINITIAL_MEMORY=256MB -sABORTING_MALLOC=0 -sSTACK_SIZE=4MB -sDEFAULT_PTHREAD_STACK_SIZE=4MB
    -sPTHREAD_POOL_SIZE=1 -sEXPORTED_FUNCTIONS=_malloc,_free
    -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAP32,HEAPF32,HEAPF64,UTF8ToString,stringToUTF8,lengthBytesUTF8)

# Put the result into the folder of the web page
set_target_properties(amiga PROPERTIES RUNTIME_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/public/core")
