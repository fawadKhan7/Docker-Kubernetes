# Node.js autoscaling on Kubernetes

This repository records one local run. An Express application was packaged with Docker, started on a Minikube cluster, and placed under CPU load. A Horizontal Pod Autoscaler raised the pod count from 2 to 5. The application, the cluster manifests, and the captured command output are in this repository. This page states what each piece is, why it was included, how the test was run, and what the measurements were.

## What is used

### Application

**Node.js** runs JavaScript outside a browser. **Express** is the HTTP library the process uses. `server.js` has two routes. `/` returns a short JSON status. `/work` computes 100 million square roots before it responds. That route exists so the process consumes CPU and the autoscaler has a metric to react to.

### Image

**Docker** builds an image: the application files, its dependencies, and the command that starts it. The image here is tagged `my-node-app:v1`. The instructions are in `Dockerfile`. A container is a running copy of that image. The cluster starts containers from this image rather than from a checkout of the source.

### Cluster

**Kubernetes** starts containers, restarts them when they stop, and can change how many copies are running. **Minikube** is a Kubernetes cluster that runs on a single machine. It was used so the test could run locally, without a cloud account. **kubectl** is the command-line client for that cluster. It applies the manifests, lists pods, and opens a port from the machine into the cluster.

### Workload

The files in `k8s/` are the cluster configuration.

- A **Pod** is the smallest unit Kubernetes runs. Each pod here is one container of the Node.js application.
- A **Deployment** keeps a requested number of identical pods running and replaces them if they stop. This Deployment starts at 2 replicas. Each container requests `100m` of CPU, one tenth of a core, and is limited to `500m`, half a core. The autoscaler reports CPU as a percentage of that request, so the request is the baseline for every percentage below.
- A **Service** named `node-app-service` is a stable address in front of the pods labeled `app: node-app`. It accepts traffic on port 80 and forwards it to port 3000 on a pod.
- **Metrics Server** collects CPU and memory use from the cluster. The autoscaler reads those numbers. On Minikube it is turned on with `minikube addons enable metrics-server`.
- A **Horizontal Pod Autoscaler (HPA)** changes a Deployment's replica count from a metric. This HPA targets the `node-app` Deployment, aims for 50% of the CPU request, and stays between 2 and 5 pods. Fifty percent of a `100m` request is about `50m` of CPU per pod.

### Load

**hey** is a command-line HTTP load generator. It opens many connections at once and prints latency, status codes, and errors. A single manual request does not hold CPU high enough, for long enough, for the autoscaler to add pods. `hey` is what produced that sustained load.

## How it was tested

The Service address is inside the cluster. **kubectl port-forward** publishes it on the machine as `localhost:3000`, forwarding to Service port 80, so a program on the machine can call the application.

```bash
kubectl port-forward service/node-app-service 3000:80
hey -z 2m -c 50 http://localhost:3000/work
```

`-z 2m` keeps the test running for two minutes. `-c 50` keeps 50 requests in flight. The URL hits `/work`.

Three commands recorded the cluster while that ran:

- `kubectl get hpa -w` prints the autoscaler's CPU reading and replica count each time they change. `-w` means watch.
- `kubectl get pods -w` prints each pod's status as replicas are added.
- `kubectl top pods` prints current CPU and memory per pod. Those figures come from Metrics Server.

## Results

Before the load, CPU read 1% against the 50% target and 2 pods were running. After the load started, the reading rose to 102% and the Deployment moved to 4 pods, then to 5. Five is the configured maximum. With 5 pods already running, the reading was 250% of the target, and the replica count stayed at 5.

| Observation | CPU / target | Pods |
| --- | --- | ---: |
| Idle | 1% / 50% | 2 |
| Load begins | 102% / 50% | 2 |
| Scale-up | 102% / 50% | 4 |
| Maximum replicas | 102% / 50% | 5 |
| Still above target | 250% / 50% | 5 |

The `hey` run lasted 125.2 seconds.

| Metric | Value |
| --- | ---: |
| HTTP 200 | 621 |
| Client timeouts | 211 |
| Connections closed early (EOF) | 36 |
| Fastest response | 0.10 s |
| Average response | 2.91 s |
| Slowest response | 19.35 s |
| Requests per second | 6.93 |

A timeout means `hey` did not receive response headers before its deadline. EOF means the connection closed before a full response arrived. Both show up because `/work` holds the CPU for a long time while 50 requests are in flight.

Pods added during the test moved from `Pending` (waiting to be placed on the machine), to `ContainerCreating` (the container is starting), to `Running`.

A later `kubectl top pods` reading showed one pod at `500m` CPU, the container's limit, and the other four between `1m` and `4m`. `kubectl port-forward` to a Service keeps that session attached to one pod, so the requests from `hey` stayed on a single pod. The autoscaler still added replicas, because it was reacting to that pod's CPU, and the new pods received almost none of this particular load.

The terminal output behind these figures:

- [`results/hpa-watch.txt`](results/hpa-watch.txt)
- [`results/pod-watch.txt`](results/pod-watch.txt)
- [`results/kubectl-top-pods.txt`](results/kubectl-top-pods.txt)
- [`results/load-test-hey.txt`](results/load-test-hey.txt)
