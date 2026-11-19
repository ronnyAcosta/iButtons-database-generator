; Instalador de DriverID Database Generator (Inno Setup 6).
;
; Empaqueta la app que ya armó `electrobun build`. No se compila a mano:
; `pnpm build:win` (scripts/build-win.ts) descomprime la app en
; build/installer-staging/ y llama a ISCC.exe pasando:
;   /DAppVersion=<versión de package.json>
;   /DStagingDir=<carpeta con bin/, lib/ y Resources/>
;   /DOutputDir=<carpeta artifacts/>

#ifndef AppVersion
  #error Falta /DAppVersion. Compilar con `pnpm build:win`.
#endif
#ifndef StagingDir
  #error Falta /DStagingDir. Compilar con `pnpm build:win`.
#endif
#ifndef OutputDir
  #define OutputDir "..\artifacts"
#endif

#define AppName "DriverID Database Generator"
#define AppPublisher "Ronny Acosta"
#define AppExe "bin\launcher.exe"
; Carpeta de datos que crea Electrobun (WebView2, preferencias). Sale del
; `identifier` de electrobun.config.ts y no depende de dónde se instale la app.
#define AppDataDir "{localappdata}\com.driverid.database-generator"

[Setup]
; AppId fijo: identifica la app en "Programas instalados" y en las actualizaciones.
; No cambiarlo nunca.
AppId={{CF502FED-9391-4269-9650-76AB06FBBCB1}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
VersionInfoVersion={#AppVersion}
VersionInfoDescription=Instalador de {#AppName}

; Instalación por usuario, sin pedir permisos de administrador.
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\{#AppName}
DisableProgramGroupPage=yes
UsePreviousAppDir=yes

ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; WebView2 viene con Windows 11 (y con las actualizaciones de Windows 10).
MinVersion=10.0

OutputDir={#OutputDir}
OutputBaseFilename=DriverID-Database-Generator-Setup-{#AppVersion}
SetupIconFile=..\build\icon.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
WizardStyle=modern
Compression=lzma2/ultra64
SolidCompression=yes
; Cierra la app si está abierta al instalar una versión nueva.
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; Restos del instalador de consola de Electrobun (versiones anteriores a este
; instalador). Se conserva {#AppDataDir}\stable\WebView2 (preferencias).
Type: filesandordirs; Name: "{#AppDataDir}\stable\app"
Type: filesandordirs; Name: "{#AppDataDir}\stable\self-extraction"

[Files]
Source: "{#StagingDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
; Mismo nombre que usaba el instalador de Electrobun, así reemplaza sus accesos directos.
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}\bin"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}\bin"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; WorkingDir: "{app}\bin"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
; La ventana la maneja bun.exe; si la app sigue abierta, sus archivos no se pueden borrar.
; Solo se cierran los procesos que corren desde la carpeta de instalación.
Filename: "powershell.exe"; Parameters: "-NoProfile -NonInteractive -Command ""Get-Process | Where-Object {{ $_.Path -like '{app}\*' } | Stop-Process -Force"""; Flags: runhidden waituntilterminated; RunOnceId: "StopApp"

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
Type: filesandordirs; Name: "{#AppDataDir}"
