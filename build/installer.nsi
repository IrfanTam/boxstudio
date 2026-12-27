Unicode true
!include MUI2.nsh
Name "BoxStudio"
BrandingText "PT Visi Rekayasa Nusantara"
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "BoxStudio"
VIAddVersionKey "CompanyName" "PT Visi Rekayasa Nusantara"
VIAddVersionKey "LegalCopyright" "PT Visi Rekayasa Nusantara"
VIAddVersionKey "FileDescription" "BoxStudio Setup"
VIAddVersionKey "FileVersion" "1.0.0"
OutFile "../out/BoxStudio-Setup-Windows.exe"
InstallDir "$LOCALAPPDATA\Programs\BoxStudio"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "icon.ico"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\BoxStudio"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\BoxStudio.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Indonesian"
Section
  SetOutPath "$INSTDIR"
  File /r "../dist/BoxStudio-win32-x64/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\BoxStudio.lnk" "$INSTDIR\BoxStudio.exe"
  CreateShortcut "$DESKTOP\BoxStudio.lnk" "$INSTDIR\BoxStudio.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "BoxStudio"
  WriteRegStr HKCU "${UN}" "Publisher" "PT Visi Rekayasa Nusantara"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\BoxStudio.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\BoxStudio.lnk"
  Delete "$DESKTOP\BoxStudio.lnk"
  ; hanya hapus folder buatan installer
  IfFileExists "$INSTDIR\BoxStudio.exe" 0 +2
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UN}"
SectionEnd
