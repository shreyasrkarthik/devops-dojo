---
id: images
title: Images, tags and registries
module: basics
type: concept
xp: 15
summary: An image is the packaged app; a registry is where images live.
---
If a container is a *running* app, an **image** is the *packaged* app: a read-only snapshot of the files the container starts from, plus metadata such as which command to run. Think **class vs object**: one image, many containers.

### Building one: the Dockerfile
A `Dockerfile` is a recipe. Here's the real one for `orders-api` (shortened):

```dockerfile
FROM golang:1.24-alpine AS build      # stage 1: a box with the Go compiler
WORKDIR /src
COPY . .
RUN go build -o /out/orders-api .      # compile

FROM gcr.io/distroless/static:nonroot  # stage 2: a nearly empty box
COPY --from=build /out/orders-api /orders-api
USER 65532                             # don't run as root
ENTRYPOINT ["/orders-api"]
```
This is a **multi-stage build**: compile in a big image, then copy only the binary into a tiny one. Smaller images pull faster and have fewer security holes. Each instruction creates a **layer**, and layers are cached and shared between images.

Build it with `docker build -t devops-dojo/orders-api:1.0.0 .`

### Reading an image name
```
ghcr.io / acme / orders-api : 1.4.2 @ sha256:9f86d08…
└──┬──┘   └───────┬───────┘   └─┬─┘   └─────┬─────┘
registry      repository        tag        digest
```
- **registry**: the server that stores images (Docker Hub is the default if you omit it, plus `ghcr.io`, AWS ECR, Google Artifact Registry…).
- **repository**: the image's name.
- **tag**: a human label like a version. **Tags can be moved**: someone can push a new image as `1.4.2`.
- **digest**: a hash of the exact content. It **can never change**, and it's the safest way to pin.

### The `latest` trap
`latest` is just a tag that means "whatever was pushed last without a tag". It isn't automatically the newest, and it changes under you. Production manifests always pin a version (or digest). You'll see what `latest` does to Kubernetes' pull behavior in a later incident.

### Push and pull
CI does `docker push` to a registry. Every node that needs to run the app does a **pull**. In KIND there's a shortcut: `kind load docker-image` copies an image straight into the nodes, with no registry involved. That's why our lessons use `devops-dojo/orders-api:1.0.0` without a registry prefix.

## Task
Answer the checkpoint questions.
