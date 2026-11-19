; Instalador de DriverID Database Generator (Inno Setup 6).
;
; Empaqueta la app que ya armó `electrobun build`. No se compila a mano:
; `pnpm build:win` (scripts/build-win.ts) descomprime la app en
; build/installer-staging/ y llama a ISCC.exe pasando:
;   /DAppVersion=<versión de package.json>
;   /DStagingDir=<carpeta con bin/, lib/ y Resources/>
;   /DOutputDir=<carpeta artifacts/>
;   /DWebView2Bootstrapper=<MicrosoftEdgeWebview2Setup.exe, ya verificado>
; Solo para probar la instalación de WebView2 en una PC que ya lo tiene:
;   /DForceWebView2 (lo trata como ausente).

#ifndef AppVersion
  #error Falta /DAppVersion. Compilar con `pnpm build:win`.
#endif
#ifndef StagingDir
  #error Falta /DStagingDir. Compilar con `pnpm build:win`.
#endif
#ifndef WebView2Bootstrapper
  #error Falta /DWebView2Bootstrapper. Compilar con `pnpm build:win`.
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
; Solo se extrae si hace falta (ver InstallWebView2 en [Code]).
Source: "{#WebView2Bootstrapper}"; Flags: dontcopy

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

[Code]
// La app dibuja su ventana con el WebView2 Runtime de Windows. Windows 11 lo
// trae y Windows 10 casi siempre lo recibe por Windows Update; si falta, se
// instala con el bootstrapper de Microsoft (descarga el runtime; sin admin).

const
  // Id del WebView2 Runtime en EdgeUpdate (documentado por Microsoft).
  WebView2ClientKey = 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function IsVersionPresent(RootKey: Integer): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(RootKey, WebView2ClientKey, 'pv', Version)
    and (Version <> '') and (Version <> '0.0.0.0');
end;

function IsWebView2Installed(): Boolean;
begin
#ifdef ForceWebView2
  Result := False;
#else
  // Instalación por máquina (vista de 32 bits del registro) o por usuario.
  Result := IsVersionPresent(HKLM32) or IsVersionPresent(HKCU);
#endif
end;

procedure InstallWebView2();
var
  Bootstrapper: String;
  ResultCode: Integer;
begin
  WizardForm.StatusLabel.Caption := 'Instalando Microsoft Edge WebView2 Runtime…';
  ExtractTemporaryFile('{#ExtractFileName(WebView2Bootstrapper)}');
  Bootstrapper := ExpandConstant('{tmp}\{#ExtractFileName(WebView2Bootstrapper)}');
  if not Exec(Bootstrapper, '/silent /install', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    Log('No se pudo ejecutar el bootstrapper de WebView2: ' + SysErrorMessage(ResultCode))
  else
    Log('Bootstrapper de WebView2 terminó con código ' + IntToStr(ResultCode));

#ifndef ForceWebView2
  if not IsWebView2Installed() then
#else
  if ResultCode <> 0 then
#endif
    SuppressibleMsgBox(
      'No se pudo instalar Microsoft Edge WebView2 Runtime, que la app necesita para abrir su ventana.' + #13#10#13#10 +
      'Revise la conexión a internet y vuelva a ejecutar este instalador, o instálelo desde ' +
      'https://developer.microsoft.com/microsoft-edge/webview2/',
      mbError, MB_OK, IDOK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and not IsWebView2Installed() then
    InstallWebView2();
end;
