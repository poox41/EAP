#!/bin/bash

BUILD_TARGET=""
PROXY_ARGS=""

while [[ "$#" -gt 0 ]]; do
  case $1 in
    --build-target)
      BUILD_TARGET="$2"
      shift 2
      ;;
    *)
      echo "Unknown parameter: $1"
      exit 1
      ;;
  esac
done

if [ -n "$HTTP_PROXY" ] || [ -n "$http_proxy" ]; then
    PROXY_ARGS="$PROXY_ARGS --build-arg HTTP_PROXY=${HTTP_PROXY:-$http_proxy}"
fi
if [ -n "$HTTPS_PROXY" ] || [ -n "$https_proxy" ]; then
    PROXY_ARGS="$PROXY_ARGS --build-arg HTTPS_PROXY=${HTTPS_PROXY:-$https_proxy}"
fi
if [ -n "$NO_PROXY" ] || [ -n "$no_proxy" ]; then
    PROXY_ARGS="$PROXY_ARGS --build-arg NO_PROXY=${NO_PROXY:-$no_proxy}"
fi

if [ -n "$BUILD_TARGET" ]; then
  echo "Building specific target: $BUILD_TARGET"
  docker compose build $PROXY_ARGS $BUILD_TARGET
else
  echo "Building all targets"
  docker compose build $PROXY_ARGS
fi
