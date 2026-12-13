# Concepts explained simply

This page explains the moving parts without assuming prior Docker or Kubernetes experience.

## Docker

Docker helps package an application with the runtime and dependencies it needs. The goal is to make the environment more consistent between a developer's computer, a test environment, and deployment.

- **Dockerfile:** a set of build instructions.
- **Image:** the packaged, reusable artifact created from those instructions.
- **Container:** a running instance created from an image.
- **Registry:** a place to store and distribute images, such as Docker Hub.

An image is not the same thing as a running container. You can create multiple containers from one image.

A container does not install its packaged Node.js runtime and dependencies globally on the host operating system. It runs in an isolated environment using the host's container runtime. Docker Desktop on macOS runs Linux containers inside a lightweight Linux VM.

## Kubernetes

Kubernetes manages containerized workloads across a cluster.

- **Cluster:** the Kubernetes environment, made up of control-plane components and worker nodes.
- **Node:** a machine in the cluster where workloads can run.
- **Pod:** the smallest deployable unit Kubernetes schedules. A Pod can contain one or more containers. This demo uses one container per Pod.
- **Deployment:** declares the desired application state, such as how many Pod replicas should exist.
- **Service:** provides a stable network endpoint for a changing set of Pods.
- **HPA:** changes the desired replica count based on observed metrics and configured targets.

Kubernetes generally manages Pods, not raw Docker containers directly. It uses a container runtime that implements the Container Runtime Interface (CRI), for example containerd or CRI-O. Docker Engine is not required as the Kubernetes runtime.

## CPU usage

The CPU is the processing capacity used to execute instructions. CPU utilization describes how much of the available or requested CPU is being used over a measurement interval.

The demo sets a CPU request of `100m` and a CPU limit of `500m`.

- `100m` means one-tenth of one CPU core.
- `500m` means half of one CPU core.
- An HPA target of 50% means an average of 50% of the requested CPU, approximately `50m` for this demo's request.

The HPA's `TARGETS` column may show values such as `102%/50%`: the measured average CPU utilization is 102% of the CPU requests, while the configured target is 50%.

A CPU limit is not the HPA target. It is a cap on CPU use by the container.

## Memory

Memory (RAM) is working space used by a running process. The `kubectl top pods` command can display current memory usage. This demo's HPA scales on CPU only; memory is configured as a request and limit but is not an HPA scaling metric.

## Why replicas?

A replica is another running copy of the application workload. More replicas can provide more application capacity and resilience, assuming the workload can be served in parallel and the rest of the system can keep up.

More Pods do not guarantee more throughput in every situation. The database, external APIs, CPU limits, network, and traffic distribution can become bottlenecks.

## Why did the experiment show one busy Pod?

The captured `kubectl top pods` snapshot showed one Pod using `500m` and four using very little CPU. One likely contributor is that the load test used `kubectl port-forward service/...`. Port-forwarding to a Service selects a backing Pod for the forwarding session; it should not be assumed to spread a single forwarded connection evenly over all Pods.

This is a useful lesson: **autoscaling creates capacity; traffic routing determines how requests reach that capacity.**
