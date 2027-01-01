import { execSync } from 'node:child_process';

/** Dev QA id: PR number when set by CI, else parse merge commit, else short SHA. */
export function getBuildLabel() {
  const fromEnv = process.env.VITE_CC_BUILD_ID?.trim();
  if (fromEnv) return fromEnv;

  try {
    const subject = execSync('git log -1 --pretty=%s', { encoding: 'utf8' }).trim();
    const pr = subject.match(/#(\d+)\b/);
    if (pr) return `PR${pr[1]}`;
  } catch {
    /* no git */
  }

  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}