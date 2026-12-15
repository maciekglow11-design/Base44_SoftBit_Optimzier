Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!include "WinVer.nsh"

!ifndef APP_DIR
  !error "APP_DIR must point to the complete packaged application"
!endif
!ifndef OUTPUT_FILE
  !error "OUTPUT_FILE must be supplied"
!endif
!ifndef APP_VERSION
  !define APP_VERSION "1.2.0"
!endif

Name "SoftBit Optimizer"
OutFile "${OUTPUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\SoftBit Optimizer"
RequestExecutionLevel user
SetCompressor /SOLID zlib
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "SoftBit Optimizer"
!ifdef SIGNED_BUILD
  VIAddVersionKey "FileDescription" "SoftBit Optimizer Setup"
!else
  VIAddVersionKey "FileDescription" "SoftBit Optimizer Setup (unsigned beta)"
!endif
VIAddVersionKey "CompanyName" "SoftBit"
VIAddVersionKey "OriginalFilename" "SoftBit-Optimizer-${APP_VERSION}-Setup.exe"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright (c) SoftBit"
Icon "icon.ico"
UninstallIcon "icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\SoftBit Optimizer.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "English"

LangString CloseApp ${LANG_POLISH} "Zamknij SoftBit Optimizer przed instalacją lub odinstalowaniem, aby zapisać ustawienia i przywrócić aktywny profil gry."
LangString CloseApp ${LANG_ENGLISH} "Close SoftBit Optimizer before installing or uninstalling to save settings and restore any active game profile."
LangString WrongSystem ${LANG_POLISH} "Wymagany jest 64-bitowy Windows 10 lub 11."
LangString WrongSystem ${LANG_ENGLISH} "64-bit Windows 10 or 11 is required."
LangString UnsafePath ${LANG_POLISH} "Nieprawidłowy folder instalacji. Żadne pliki nie zostały usunięte."
LangString UnsafePath ${LANG_ENGLISH} "Unexpected installation folder. No files have been removed."

!macro CheckClosed
  IfFileExists "$INSTDIR\SoftBit Optimizer.exe" 0 done
  System::Call 'kernel32::CreateFileW(w "$INSTDIR\SoftBit Optimizer.exe", i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r0'
  ${If} $0 == -1
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(CloseApp)"
    Abort
  ${EndIf}
  System::Call 'kernel32::CloseHandle(p r0)'
  done:
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "$(WrongSystem)"
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "$(WrongSystem)"
    Abort
  ${EndIf}
  ; Never permit /D= to turn installation or removal into arbitrary folder deletion.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\SoftBit Optimizer"
  SetShellVarContext current
  !insertmacro CheckClosed
FunctionEnd

Function un.onInit
  SetShellVarContext current
  ${If} $INSTDIR != "$LOCALAPPDATA\Programs\SoftBit Optimizer"
    MessageBox MB_OK|MB_ICONSTOP "$(UnsafePath)"
    Abort
  ${EndIf}
  !insertmacro CheckClosed
FunctionEnd

Section "SoftBit Optimizer"
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "${APP_DIR}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\SoftBit Optimizer"
  CreateShortcut "$SMPROGRAMS\SoftBit Optimizer\SoftBit Optimizer.lnk" "$INSTDIR\SoftBit Optimizer.exe"
  CreateShortcut "$SMPROGRAMS\SoftBit Optimizer\Odinstaluj.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\SoftBit Optimizer.lnk" "$INSTDIR\SoftBit Optimizer.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "DisplayName" "SoftBit Optimizer"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "DisplayIcon" "$INSTDIR\SoftBit Optimizer.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "Publisher" "SoftBit"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  SectionGetSize 0 $0
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "EstimatedSize" $0
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer" "NoRepair" 1
SectionEnd

Section "Uninstall"
  ; AppData, ProgramData backups and Windows tweaks are deliberately untouched.
  Delete "$DESKTOP\SoftBit Optimizer.lnk"
  RMDir /r "$SMPROGRAMS\SoftBit Optimizer"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftBitOptimizer"
  RMDir /r "$INSTDIR"
SectionEnd
