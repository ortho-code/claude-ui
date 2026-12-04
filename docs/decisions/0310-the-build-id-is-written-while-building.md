# The build id is written while building

- **Date:** 2026-12-04
- **Area:** [Reading sessions](../architecture/sessions.md#reading-sessions)

## Decision

The hash that names a build of the code the main process runs, which the kept session reads belong to ([0309](0309-what-each-transcript-says-is-kept-across-restarts.md)), is made by the main build, right after compiling, and written to one file beside the compiled main code, `dist/main/build-id.txt`, which is left out of its own hash.
A launch reads that one file; when it cannot, nothing is kept or used, and the log says why.

## Why

An installed app runs its code from inside an archive, and whether Electron answers a walk of the folders in that archive as it does on disk was never tried; if it does not, every launch of an installed app would read every transcript again, while a launch from source stayed warm, so nobody working from source would notice.
The file is packed into the archive beside the compiled code, and Electron reads a file there through the same index of the archive it loads the app's code by, so a read of one named file rests on nothing the app's own start does not.
It also takes the hashing of about 1.3 MB off every launch.

## Turned down

- Hashing the folders at each launch, as at first: it rests on the walk the archive was never tried with.
- Packing the build into an archive in a test and walking it there: it proves a mechanism this makes unnecessary, and costs every CI run the time to pack.
