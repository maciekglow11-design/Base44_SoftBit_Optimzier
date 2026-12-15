const path = require('node:path');

// The installer is a web-only download, not an input to the next desktop release.
function includeDesktopBundleFile(bundleRoot, file) {
  const relative = path.relative(bundleRoot, file).split(path.sep).join('/');
  return !/^(?:client|public)\/downloads(?:\/|$)/.test(relative);
}

module.exports = { includeDesktopBundleFile };