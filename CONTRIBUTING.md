# Contributing guidelines

Thank you for considering to contribute to the app. 🙌 This document describes the process and how to set up your
development environment.

## Before you start

To avoid duplication of or unnecessary work, please make sure that your idea or feature is in line with the aims of this
project. The primary goal of this app is to facilitate the tradition of _Couleurbummel_.

Please have a quick look at the existing [issues]. If your idea isn't listed there, create an issue first and describe
it; particularly if it's a larger one. This helps us to ensure that we can merge your contribution once it's done.

## Requirements

The following are the general requirements for contributions. They aren't enforced dogmatically, but serve as a
guideline.

### Inclusivity

New features should be inclusive of as many corporations as possible. There may be exceptions to that rule which we can
discuss on the issue page.

### Language

Contributions must support at German and English languages.

## Development environment

Couleurbummel is written in [React Native] with TypeScript. Please follow
the [instructions on their website](https://reactnative.dev/docs/environment-setup) first.

## Dependencies

Node 16 - See `.node-version` for the specific version.

The project uses `yarn` 3 as a package manager and makes use of its [zero-installs] strategy, which means that all
dependencies (`.yarn/cache`) are committed to the repository.

Run `corepack enable` to enable `yarn` and install the dependencies.

```shell
yarn install
```

To run the iOS version, you additionally need to install the Cocoapods dependencies.

```shell
cd ios
pod install
```

Depending on the app you're looking to build, you'll additionally need the following:

### Android

- Java 17 to compile the Android app

### iOS

- Ruby 2.7.5 in order to run Cocoapods for iOS - See `.ruby-version` for the specific version
- Xcode 14 and the SDKs that come with it

### Adding new dependencies

Since the project is using [zero-installs], make sure changes to the cache (`.yarn` directory) are committed when adding
or removing dependencies. If you're adding dependencies. This is easiest if you only use the `yarn add`
and `yarn remove` commands, respectively. Both will update the package files and the cache.

The linter job in the CI will fail if not all changes are committed. It runs the following command to ensure that the
lockfiles and dependency files aren't changed after the installation:

```shell
yarn install --immutable --immutable-cache --check-cache
```

If a dependency is only used for developing/testing/linting, please add the `--dev` or `-D` flag with `yarn add` to
avoid installing it into release versions.

## Running

In a shell, start Metro from the root of the repository:

```shell
yarn start
```

In a second shell, you can run the app in either the simulator or on a real device connected via USB:

```shell
yarn ios
yarn android
```

If you're running the app on a real device, it might need to be prepared. Please follow the instructions on
the [React Native website](https://reactnative.dev/docs/running-on-device).

The Android app uses the bundled `resources/database.json`.

The iOS app still uses the Firebase database configured in `.env` (or a JSON dump with test entries when
`DATABASE_TYPE` is not `prod`).

## Environment variables

Some settings can be made in the `.env` file in the root of the repository. You can leave all of them unchanged for
testing. The `DATABASE_*` variables are only used by the iOS app; the Android app does not contact Firebase and renders
OpenStreetMap tiles instead of Google Maps.

[issues]: https://github.com/muffix/couleurbummel/issues

[React Native]: https://reactnative.dev/

[zero-installs]: https://yarnpkg.com/features/zero-installs
