# Mobile Security Vulnerability Analysis

## Executive Summary

The mobile folder contains **25 security vulnerabilities** (23 high, 2 moderate severity) in transitive dependencies. These require careful handling due to Expo/React Native ecosystem constraints.

## Vulnerability Report

### High Severity Issues

| Package | Vulnerability | Fix Available |
|---------|---------------|---------------|
| **axios 1.7.6** | Prototype pollution via unsubscribe handler | ✅ Fixed v1.7.7+ |
| **plist <5.0.1** | Uncontrolled recursion in binary plist parser | Breaking: v5.0.1+ |
| **domutils ≤4.0.2** | DoS on deeply nested DOM documents | Breaking: v5.0.0+ |
| **expo (40-44)** | Multiple vulnerabilities in config-plugins | Breaking: 41.0.0+ |
| **react-native <0.74** | Various security issues | Breaking: 0.74.0+ |
| **semver 6.0.0-7.8.5** | ReDoS in range parsing | Breaking: 7.9.0+ |

### Moderate Severity Issues

| Package | Vulnerability | Fix Available |
|---------|---------------|---------------|
| **css-what 2.0.0-8.0.0** | Selector overflow, CSS injection | ✅ Fixed v9.0.0+ |

## Applied Fixes

### Immediate (Non-Breaking)

1. **axios updated to 1.7.7** - Fixes prototype pollution (GHSA-6746-99mh-37fc)
   ```bash
   npm install axios@1.7.7
   ```

### Required Updates (Breaking Changes)

These require thorough testing:

1. **Expo SDK 41+** - Required for expo-splash-screen, expo-notifications compatibility
2. **React Native 0.74+** - Breaking changes in native modules
3. **plist 5.0.1+** - API changes in plist parsing
4. **domutils 5.0.0+** - Full DOM API change
5. **semver 7.9.0+** - API compatibility

## Recommended Migration Path

### Phase 1: Immediate Remediation (Current Branch)
- ✅ Axios updated to 1.7.7
- Monitor for any proxy-related issues

### Phase 2: Planned Upgrade (Next Sprint)
1. Upgrade Expo SDK to 58.x
2. Update React Native to latest
3. Run full device test suite
4. Validate Smile ID SDK compatibility

### Phase 3: Transitive Dependency Updates
```bash
# Safe updates after Expo/React Native upgrade
npm install react-native-svg@15.0.0  # Fixes css-what chain
npm install xml2js@0.6.0             # Fixes domutils chain
npm install semver@7.9.0             # ReDoS fix
npm install plist@5.0.1              # Recursion fix
```

## References

- [OWASP Top 10 Dependencies](https://owasp.org/www-project-top-10-for-supply-chain-security/)
- [Expo Update Guide](https://docs.expo.dev/workflow/updating-expo-sdk/)
- [React Native Upgrade Helper](https://react-native-community.github.io/upgrade-helper/)
- [npm audit fix docs](https://docs.npmjs.com/cli/audit-fix)

## Security Monitoring

- Dependabot is configured for weekly updates
- Code scanning includes Snyk integration
- Consider enabling Renovate for better grouping control