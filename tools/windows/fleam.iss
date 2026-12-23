; Windows installer for the fleam command.
; Build with: iscc /DMyAppVersion=0.1.0 tools\windows\fleam.iss

#ifndef MyAppVersion
  #define MyAppVersion "0.1.0"
#endif

#define MyAppName "fleam"
#define MyAppPublisher "regueiroangel"
#define MyAppURL "https://github.com/regueiroangel/fleam"

[Setup]
AppId={{65664068-331c-4c54-bce1-75b723c369ed}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/issues
AppUpdatesURL={#MyAppURL}/releases
DefaultDirName={localappdata}\Programs\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\dist
OutputBaseFilename=fleam-{#MyAppVersion}-windows-x86_64-setup
SetupIconFile=..\..\assets\fleam.ico
UninstallDisplayIcon={app}\fleam.ico
UninstallDisplayName={#MyAppName}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ChangesEnvironment=yes
LicenseFile=..\..\LICENSE

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "..\..\build\fleam.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\assets\fleam.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\THIRD-PARTY-NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\fleam help"; Filename: "{cmd}"; Parameters: "/K ""{app}\fleam.exe"" --help"; WorkingDir: "{app}"; IconFilename: "{app}\fleam.ico"; Comment: "Open fleam help"

[Run]
Filename: "{cmd}"; Parameters: "/K ""{app}\fleam.exe"" --help"; Description: "Open fleam help"; Flags: nowait postinstall skipifsilent unchecked

[Registry]
Root: HKCU; Subkey: "Environment"; ValueType: expandsz; ValueName: "Path"; ValueData: "{olddata};{app}"; Check: NeedsAddPath(ExpandConstant('{app}'))

[Code]
function NeedsAddPath(Dir: string): Boolean;
var
  Current: string;
begin
  if not RegQueryStringValue(HKCU, 'Environment', 'Path', Current) then
  begin
    Result := True;
    exit;
  end;
  Result := Pos(';' + Uppercase(Dir) + ';', ';' + Uppercase(Current) + ';') = 0;
end;

procedure RemoveFromPath(Dir: string);
var
  Current, Rest, Item, Updated: string;
  Found: Boolean;
begin
  if not RegQueryStringValue(HKCU, 'Environment', 'Path', Current) then
    exit;
  Updated := '';
  Found := False;
  Rest := Current;
  while Rest <> '' do
  begin
    if Pos(';', Rest) > 0 then
    begin
      Item := Copy(Rest, 1, Pos(';', Rest) - 1);
      Delete(Rest, 1, Pos(';', Rest));
    end
    else
    begin
      Item := Rest;
      Rest := '';
    end;
    if (Item <> '') and (Uppercase(Item) = Uppercase(Dir)) then
      Found := True
    else if Item <> '' then
    begin
      if Updated <> '' then
        Updated := Updated + ';';
      Updated := Updated + Item;
    end;
  end;
  if Found then
  begin
    if Updated = '' then
      RegDeleteValue(HKCU, 'Environment', 'Path')
    else
      RegWriteExpandStringValue(HKCU, 'Environment', 'Path', Updated);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    RemoveFromPath(ExpandConstant('{app}'));
end;
