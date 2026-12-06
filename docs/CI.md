# Continuous integration

MalwareGuard checks dependency advisories, types and formatting, secret exposure,
production builds and tests on pushes and pull requests to main. Each job must
pass before the change is ready to merge. The app checks out the SDK at a pinned
commit; update that pin when adopting a new SDK version.

In GitHub, open Settings > Branches > Branch protection rules for main. Require
all five MalwareGuard job checks and enable "Require branches to be up to date
before merging". A failing required job then blocks merging until it is fixed.
