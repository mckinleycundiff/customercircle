## Summary

<!-- What changed and why -->

## Dev QA

- [ ] Tested on dev Grok apps (or reason not needed)
- [ ] CI green (Build assess + Build ibo)

## Production

- [ ] No prod secrets committed (`config.production.js` is gitignored)
- [ ] If releasing to prod: run **Production release gate** workflow after merge and follow [DEPLOYMENT_ENVIRONMENTS.md](../docs/DEPLOYMENT_ENVIRONMENTS.md)