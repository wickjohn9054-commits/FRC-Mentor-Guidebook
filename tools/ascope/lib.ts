// Copyright (c) 2021-2026 Littleton Robotics
// http://github.com/Mechanical-Advantage
//
// Use of this source code is governed by a BSD
// license that can be found in the LICENSE file
// at the root directory of this project.

// Practice copy: everything our replacement for the Electron main process and
// the robot simulator borrow from AdvantageScope itself. build.mjs copies this
// file into the AdvantageScope source as src/practice/lib.ts.

export { Decoder as MsgpackDecoder, Encoder as MsgpackEncoder } from "@msgpack/msgpack";
export { WPILOGEncoder, WPILOGEncoderRecord } from "../hub/dataSources/wpilog/WPILOGEncoder";
export { getBestLanguage, setupI18n, translateHTML } from "../i18n/i18n";
export { filterAndSortAssets, parseField2d, parseField3d, parseJoystick, parseRobot } from "../main/assetUtil";
export { getDefaultDsLayout } from "../main/lite/dsLayout";
export { BUILD_DATE, COPYRIGHT, LITE_VERSION as VERSION } from "../shared/buildConstants";
export { ensureThemeContrast } from "../shared/Colors";
export { Field2dCameraMode } from "../shared/Field2dCameraMode";
export { KeyboardUtil } from "../shared/KeyboardUtil";
export { default as LineGraphFilter } from "../shared/LineGraphFilter";
export { default as Log } from "../shared/log/Log";
export { default as LoggableType } from "../shared/log/LoggableType";
export { DEFAULT_PREFS, getLiveModeName, mergePreferences } from "../shared/Preferences";
export { getSourceListPrefix, isChildOf, tOption, tType, tValue } from "../shared/SourceListConfig";
export {
  default as TabType,
  getAllTabTypes,
  getDefaultTabTitle,
  getTabAccelerator,
  getTabIcon
} from "../shared/TabType";
export { Units } from "../shared/units";
export { createUUID, formatDate, getWpilibDocsUrl } from "../shared/util";
export { default as VideoSource } from "../shared/VideoSource";
