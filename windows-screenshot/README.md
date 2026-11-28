# windows-screenshot

Insert the file path of the most recently modified Windows/WSL system screenshot into Pi's editor via `/screenshot`. The extension is named `windows-screenshot` because it only does something on Windows or WSL.

Searches standard and localized `Pictures/Screenshots` and OneDrive screenshot directories under `USERPROFILE` on Windows or `/mnt/c/Users` on WSL.


## Install

```sh
pi install npm:@rol1n/pi-kit
```

Included and loaded by default in `@rol1n/pi-kit`. See [resource selection](../README.md#resource-selection) to disable this entry or load only selected extensions.