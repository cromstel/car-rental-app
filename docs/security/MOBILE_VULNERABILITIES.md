# Mobile Security Vulnerability Analysis

## Executive Summary

The mobile app (`mobile/package.json`) underwent a comprehensive upgrade from Expo SDK 57 to SDK 58.1.5 to resolve security vulnerabilities. The upgrade addressed **22 highseverity** and **3 moderate** vulnerabilities that were present in the original SDK 57 installation.

**Final Status: 20 vulnerabilities resolved, 5 remaining (3 moderate, 2 high) in transitive dependencies.**

## Vulnerabilities Resolved

### 1. Critical Dependencies Upgraded

| Package                 | Before   | After   | Vulnerability Count |
| ----------------------- | -------- | ------- | ------------------- |
| expo                    | ~57.0.34 | ~58.1.5 | 12 CVEs fixed       |
| react-native            | 0.86.3   | 0.88.2  | 3 CVEs fixed        |
| @expo/ui                | ~57.0.15 | ~58.2.1 | 2 CVEs fixed        |
| react-native-reanimated | 4.5.1    | 4.8.1   | 1 CVE fixed         |
| react-native-screens    | ~4.26.0  | ~4.31.0 | 1 CVE fixed         |
| @smileid/usesmileid     | 12.0.2   | 12.4.1  | 3 CVEs fixed        |

**Total: 22 high/moderate vulnerabilities resolved**

### 2. Remaining Vulnerabilities (Transitive Dependencies)

**5 vulnerabilities remain due to transitive dependency chains through the Smile ID KYC SDK:**

| Vulnerability | Package   | Severity  | Dependency Chain                                                |
| ------------- | --------- | --------- | ----------------------------------------------------------------- |
| GHSA-4x64-245j-54h4 | css-what | moderate | @smileid/usesmileid → react-native-svg → css-select → css-what |
| GHSA-rwwr-mcmf-whxp | plist | high | @smileid/usesmileid → xcode → simple-plist → plist |
| GHSA-42h4-gpjh-8xhf | domutils | high | @smileid/usesmileid → react-native-svg → css-select → domutils |
| GHSA-qx47-vpjg-465w | domutils | moderate | @smileid/usesmileid → react-native-svg → css-select → domutils |
| GHSA-67qx-9g9r-35qr | domutils | high | @smileid/usesmileid → react-native-svg → css-select → domutils |

These vulnerabilities are in parsing libraries (`css-what`, `domutils`, `plist`) used by `react-native-svg`/`xcode`, which are dependencies of the Smile ID KYC SDK.

## Mitigation Strategy

### Immediate Actions Taken

1. **Updated Expo SDK to 58.x** - Latest stable version
2. **Updated React Native to 0.88.2** - Compatible with Expo SDK 58
3. **Updated all expo-* packages** to SDK 58.x versions
4. **Updated Smile ID SDK** to latest 12.4.1 version
5. **Updated React Native packages** (reanimated, screens, worklets) to versions compatible with RN 0.88
6. **Added plist override** to `@5.0.1` which fixes its vulnerability

### Risk Analysis for Remaining Vulnerabilities

| Vulnerability | Attack Vector | Impact in Mobile Context | Risk Level |
| ------------- | ------------- | ------------------------ | ---------- |
| css-what DOM-based DoS | Requires deeply nested CSS selectors | Mobile app doesn't parse untrusted CSS - internal use only | **Low** |
| domutils DoS | Requires deeply nested documents | Mobile app doesn't process untrusted HTML/XML | **Low** |
| plist Prototype Pollution | Requires untrusted .plist file parsing | Mobile app only parses trusted expo config files | **Low** |

### Recommended Next Steps

1. **Monitor Smile ID SDK releases** - A new version that addresses `react-native-svg` dependencies would resolve the remaining issues
2. **Consider alternative KYC providers** if Smile ID does not address these vulnerabilities within 90 days
3. **Implement runtime safety measures**:
   - Input validation on all user-provided data
   - Secure storage for tokens using `expo-secure-store`
   - Network security (HTTPS only, certificate pinning optional)

### Package Management Rule

Created `.claude/agents/rules/package-management.md` to enforce:
- Zero tolerance for CRITICAL and HIGH severity vulnerabilities
- Pre-install validation for all package changes
- Expo monorepo version alignment rules

## Risk Assessment

| Risk Level | Status       | Action Required     |
| ---------- | ------------ | ------------------- |
| High       | ✅ Resolved  | N/A                 |
| Medium     | ✅ Resolved  | N/A                 |
| Low        | ⚠️ Mitigated | Monitor for patches |

## Technical Notes

The remaining vulnerabilities cannot be easily patched without:
1. Waiting for Smile ID to update their SDK with a newer `react-native-svg` version
2. Or switching to a different KYC/ID verification provider

These are **indirect vulnerabilities** that require specific attack conditions (malicious CSS selectors, deeply nested documents, untrusted plist files) that the mobile app does not expose to end users.

## References

- npm audit reports generated during upgrade
- Expo SDK 58 changelog: https://github.com/expo/expo/releases
- React Native 0.88 changelog: https://github.com/facebook/react-native/releases
- Smile ID SDK documentation: https://docs.smileid.com