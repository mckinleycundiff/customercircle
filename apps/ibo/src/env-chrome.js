import pkg from '../package.json';

export const APP_VERSION = pkg.version;

/** Dev banner + build version (fixed footer). */
export function mountEnvChrome(config) {
  const CC = config || window.CC_CONFIG || {};
  document.querySelector('.env-dev-banner')?.remove();
  document.querySelector('.app-version')?.remove();

  if (CC.env !== 'production') {
    const banner = document.createElement('div');
    banner.className = 'env-dev-banner';
    banner.setAttribute('role', 'status');
    const ref = CC.projectRef ? ` · ${CC.projectRef.slice(0, 8)}` : '';
    banner.textContent = `DEV · ${CC.label || 'Development'}${ref}`;
    document.body.prepend(banner);
  }

  const ver = document.createElement('div');
  ver.className = 'app-version';
  ver.setAttribute('aria-hidden', 'true');
  const buildId = typeof __CC_BUILD_ID__ !== 'undefined' ? __CC_BUILD_ID__ : '';
  const qaId = CC.env !== 'production' && buildId ? ` · ${buildId}` : '';
  ver.textContent = `v${APP_VERSION}${qaId}`;
  document.body.append(ver);
}