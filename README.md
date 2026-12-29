# wiki-go

> Wikipedia nearby search

## Build Setup

``` bash
# install dependencies
npm install

# serve with hot reload at localhost:8080
npm run dev

# build for production with minification
npm run build

# run unit tests
npm run unit

# run e2e tests
npm run e2e

# run all tests
npm test
```

## High-priority regression checks

Install the development dependencies and Google Chrome, then run
`npm run build` and `npm run test:priority`. On recent Node versions, use
`node --openssl-legacy-provider build/build.js` if the legacy webpack build
reports an OpenSSL error. The checks start a temporary loopback server for
`dist/` at the Pages path and close it afterward. They require network access
for Mapbox GL and styles. Article and place responses are controlled so the
tests can reproduce slow and out-of-order requests without relying on DBpedia.

For detailed explanation on how things work, checkout the [guide](http://vuejs-templates.github.io/webpack/) and [docs for vue-loader](http://vuejs.github.io/vue-loader).
