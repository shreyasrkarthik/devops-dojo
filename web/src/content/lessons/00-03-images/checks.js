export default {
  quiz: [
    { q: 'Image vs container: which analogy fits best?', options: ['Image = process, container = file', 'Image = class (the template), container = object (a running instance)', 'They are the same thing', 'Image = cluster, container = node'], answer: 1, explain: 'One immutable image can start many containers, just like one class creates many objects.' },
    { q: 'In ghcr.io/acme/orders-api:1.4.2, what is "1.4.2"?', options: ['The registry', 'The repository', 'The tag', 'The digest'], answer: 2, explain: 'registry/repository:tag. A tag is a movable label; the digest (@sha256:...) is the immutable content hash.' },
    { q: 'Why do production manifests avoid the latest tag?', options: ['It is slower to pull', 'It is not guaranteed to be the newest and can point to different content over time, so deploys are not reproducible', 'Kubernetes rejects it', 'Registries delete it daily'], answer: 1, explain: 'Pin a version (or digest) so every node and every rollback runs exactly the same bits.' },
    { q: 'What does a multi-stage Dockerfile achieve for the Go service?', options: ['Faster compilation', 'A tiny final image that holds only the compiled binary, not the compiler', 'Running two apps in one image', 'Automatic tagging'], answer: 1, explain: 'Build in a large image, then copy just the output into a minimal base. Smaller and safer.' },
  ],
};
