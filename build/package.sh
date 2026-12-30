#!/bin/bash
# Membuat installer Windows, Linux, dan macOS dari Linux.
# Alat: nsis, hfsprogs, rcodesign di /tmp/rc/bin, dan mozilla/libdmg-hfsplus di /tmp/libdmg dengan build/libdmg.patch (izin file dan symlink).
cd "$(dirname "$0")/.."; R=$PWD; V=45.8.2
sh build.sh || exit 1
rm -rf dist out; mkdir out
for t in "win32 x64 ico" "darwin arm64 icns" "darwin x64 icns" "linux x64 png"; do set -- $t
  npx electron-packager app BoxStudio --platform=$1 --arch=$2 --electron-version=$V --asar --icon=build/icon.$3 --app-bundle-id=id.boxstudio.app --app-copyright='PT Visi Rekayasa Nusantara' --win32metadata.CompanyName='PT Visi Rekayasa Nusantara' --out=dist --overwrite >/tmp/pk_$1_$2.log 2>&1 || { echo GAGAL $1; exit 1; }
done
makensis -V2 build/installer.nsi >/tmp/nsis.log 2>&1; echo nsis $?
D=/tmp/deb; rm -rf $D; mkdir -p $D/DEBIAN $D/opt $D/usr/bin $D/usr/share/applications $D/usr/share/icons/hicolor/512x512/apps
cp -a dist/BoxStudio-linux-x64 $D/opt/BoxStudio; ln -s /opt/BoxStudio/BoxStudio $D/usr/bin/boxstudio
python3 -c "from PIL import Image;Image.open('build/icon.png').resize((512,512)).save('$D/usr/share/icons/hicolor/512x512/apps/boxstudio.png')"
printf '[Desktop Entry]\nName=BoxStudio\nExec=/opt/BoxStudio/BoxStudio\nIcon=boxstudio\nType=Application\nCategories=Graphics;Engineering;\n' > $D/usr/share/applications/boxstudio.desktop
printf 'Package: boxstudio\nVersion: 1.3.0\nArchitecture: amd64\nMaintainer: PT Visi Rekayasa Nusantara\nDepends: libgtk-3-0, libnss3, libasound2 | libasound2t64, libgbm1\nDescription: Desain kardus, hard case, dan casing\n' > $D/DEBIAN/control
printf '#!/bin/sh\nchmod 4755 /opt/BoxStudio/chrome-sandbox\n' > $D/DEBIAN/postinst; chmod 755 $D/DEBIAN/postinst; chmod -R go+rX $D
dpkg-deb --root-owner-group -Zxz --build $D out/BoxStudio-Linux.deb >/dev/null; echo deb $?
for a in arm64 x64; do
  n=$([ $a = arm64 ] && echo AppleSilicon || echo Intel); S=/tmp/dmg_$a; rm -rf $S /tmp/$a.img; mkdir $S
  /tmp/rc/bin/rcodesign sign dist/BoxStudio-darwin-$a/BoxStudio.app >/tmp/sign_$a.log 2>&1; echo sign $?
  cp -a dist/BoxStudio-darwin-$a/BoxStudio.app $S/
  truncate -s $(( $(du -sm $S | cut -f1) * 13 / 10 + 40 ))M /tmp/$a.img; mkfs.hfsplus -v BoxStudio /tmp/$a.img >/dev/null
  /tmp/libdmg/hfs/hfsplus /tmp/$a.img addall $S / >/tmp/add_$a.log 2>&1; echo add $?
  /tmp/libdmg/hfs/hfsplus /tmp/$a.img symlink /Applications /Applications >/dev/null
  /tmp/libdmg/dmg/dmg build /tmp/$a.img out/BoxStudio-Mac-$n.dmg >/tmp/dmg.log 2>&1; echo dmg $?
done
rm -rf /tmp/ai2; npx electron-builder --linux AppImage --prepackaged "$R/dist/BoxStudio-linux-x64" --project app -c.electronVersion=$V -c.productName=BoxStudio -c.directories.output=/tmp/ai2 -c.linux.icon="$R/build/icon.png" -c.linux.executableName=BoxStudio >/tmp/ai.log 2>&1; echo "appimage selesai"
cp /tmp/ai2/*.AppImage out/BoxStudio-Linux.AppImage
