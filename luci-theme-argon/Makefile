#
# Copyright (C) 2008-2019 Jerrykuku
#
# This is free software, licensed under the Apache License, Version 2.0 .
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Argon Theme
LUCI_DEPENDS:=+USE_APK:wget-any +!USE_APK:wget +jsonfilter +rpcd +ucode +ucode-mod-fs +ucode-mod-ubus +ucode-mod-uci
PKG_VERSION:=2.4.8
PKG_RELEASE:=20270103

CONFIG_LUCI_CSSTIDY:=
# Ship template source across stable and snapshot runtimes. Precompiled
# bytecode would require the SDK's ucode format (see issue #715).
LUCI_MINIFY_UT:=0

# 并入的 MaoFan 概览页后端默认配置（POST 升级时保留用户配置）
define Package/luci-theme-argon/conffiles
/etc/config/maofan
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
