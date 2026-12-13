# Docker + Kubernetes: Node.js Autoscaling Lab

A beginner-friendly, hands-on project showing how to package a Node.js application with Docker and run, monitor, and autoscale it with Kubernetes.

This repository documents the implementation, commands, Kubernetes manifests, observed terminal results, and lessons learned during the experiment.

> **Learning project, not a production template.** The `/work` endpoint intentionally performs CPU-heavy calculations to make autoscaling visible. It is not representative of a real business endpoint and should not be exposed publicly.

## What this project demonstrates

1. Build a small Express application.
2. Package it into a Docker image.
3. Run the image as a Docker container.
4. Start a local Kubernetes cluster with Minikube.
5. Load the local image into Minikube.
6. Run two application Pods using a Kubernetes Deployment.
7. Expose the Pods through a Kubernetes Service.
8. Collect CPU and memory metrics using Metrics Server.
9. Configure a Horizontal Pod Autoscaler (HPA).
10. Generate load and observe Kubernetes increase the Pod count.

## Architecture

```text
                    HTTP requests
                         |
                         v
                Kubernetes Service
                  node-app-service
                         |
              selects Pods with label
                   app: node-app
                         |
             +-----------+-----------+
             |           |           |
             v           v           v
          Pod 1        Pod 2       Pod N
          Node.js      Node.js     Node.js
          container    container   container
             ^           ^           ^
             +-----------+-----------+
                         |
                  Deployment
                 desired replicas
                         ^
                         |
                 Horizontal Pod
                 Autoscaler (HPA)
                         ^
                         |
                  CPU measurements
                         |
                   Metrics Server
```

The application is packaged as a Docker image. Kubernetes does not require Docker Engine specifically as its runtime; it runs containers through a compatible container runtime. In this Minikube exercise, Docker is also used as the local cluster driver.

## Repository structure

```text
docker-kubernetes-demo/
├── Dockerfile
├── .dockerignore
├── .gitignore
├── package.json
├── server.js
├── k8s/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── hpa.yaml
├── docs/
│   ├── concepts.md
│   ├── walkthrough.md
│   ├── experiment-results.md
│   └── troubleshooting.md
└── results/
    ├── load-test-hey.txt
    ├── hpa-watch.txt
    ├── pod-watch.txt
    └── kubectl-top-pods.txt
```

## Requirements

Tested workflow documented for macOS with Homebrew. You need:

- Docker Desktop
- Node.js and npm (for running the app directly, optional if only using the image)
- Homebrew
- Minikube
- kubectl
- `hey` for generating HTTP load

Install the command-line tools:

```bash
brew install minikube kubectl hey
```

Start Docker Desktop before starting Minikube.

## 1. Run the application directly with Node.js

Install dependencies:

```bash
npm install
```

Start the server:

```bash
npm start
```

Open:

- http://localhost:3000/ — basic health response
- http://localhost:3000/work — CPU-intensive response

The `/work` route runs a loop with 100,000,000 square-root calculations. This deliberately consumes CPU so that Kubernetes autoscaling can be demonstrated.

## 2. Build a Docker image

```bash
docker build -t my-node-app:v1 .
```

The Dockerfile:

- starts from `node:22-alpine`;
- sets `/app` as the working directory;
- copies package metadata and installs dependencies;
- copies the source code;
- documents port 3000;
- starts `server.js`.

Run it as a Docker container:

```bash
docker run -d -p 3000:3000 --name my-container my-node-app:v1
```

Test it at http://localhost:3000.

Useful commands:

```bash
docker ps
docker logs my-container
docker stop my-container
docker rm my-container
```

If port 3000 is already occupied by another local server, stop that server or choose another host port, for example `-p 3001:3000`.

## 3. Start a local Kubernetes cluster

Start Minikube using Docker as its driver:

```bash
minikube start --driver=docker
```

Check the cluster:

```bash
kubectl get nodes
kubectl cluster-info
```

Load the image built on your machine into Minikube:

```bash
minikube image load my-node-app:v1
```

The Kubernetes Deployment uses `imagePullPolicy: IfNotPresent`, allowing the locally loaded image to be used without pulling it from a remote registry.

## 4. Deploy the application

Apply the Deployment:

```bash
kubectl apply -f k8s/deployment.yaml
```

The Deployment requests two replicas:

```yaml
spec:
  replicas: 2
```

Each Pod runs one Node.js container. The Deployment controller maintains the desired number of Pods.

Check:

```bash
kubectl get deployments
kubectl get pods
kubectl describe deployment node-app
```

## 5. Expose the application with a Service

Apply the Service:

```bash
kubectl apply -f k8s/service.yaml
```

The Service listens on port 80 and forwards to container port 3000. Its selector matches Pods labeled `app: node-app`.

```bash
kubectl get services
```

For a simple local test, forward a local port to the Kubernetes Service:

```bash
kubectl port-forward service/node-app-service 3000:80
```

Then open http://localhost:3000.

Keep the port-forward process running while testing.

## 6. Understand CPU requests and limits

The Deployment defines:

```yaml
resources:
  requests:
    cpu: "100m"
    memory: "64Mi"
  limits:
    cpu: "500m"
    memory: "256Mi"
```

CPU is measured in cores or millicores:

- `1000m` = 1 CPU core.
- `500m` = half of one CPU core.
- `100m` = one-tenth of one CPU core.

A CPU **request** is the amount Kubernetes uses when scheduling the Pod and the reference amount for HPA CPU utilization. A CPU **limit** caps how much CPU the container can use.

Memory requests and limits work similarly as resource scheduling and enforcement settings, but memory is not measured in CPU cores.

## 7. Enable CPU metrics

The HPA needs resource metrics. Enable Metrics Server in Minikube:

```bash
minikube addons enable metrics-server
```

Give it time to become ready, then inspect resource usage:

```bash
kubectl top nodes
kubectl top pods
```

If metrics are not available immediately, wait and retry. You can inspect the Metrics Server Pod with:

```bash
kubectl get pods -n kube-system
```

## 8. Configure automatic scaling

Apply the HPA:

```bash
kubectl apply -f k8s/hpa.yaml
```

The HPA configuration means:

- target the `node-app` Deployment;
- keep at least 2 replicas;
- allow up to 5 replicas;
- aim for average CPU utilization of 50% of the Pods' CPU requests.

With a CPU request of `100m`, 50% utilization corresponds to approximately `50m` CPU usage per Pod on average.

Inspect the autoscaler:

```bash
kubectl get hpa
kubectl describe hpa node-app-hpa
```

Watch it change:

```bash
kubectl get hpa -w
```

## 9. Generate load

In one terminal, expose the Service locally:

```bash
kubectl port-forward service/node-app-service 3000:80
```

In a second terminal, run:

```bash
hey -z 2m -c 50 http://localhost:3000/work
```

Meaning:

- `-z 2m`: run the test for approximately two minutes;
- `-c 50`: use up to 50 concurrent workers;
- `/work`: call the CPU-intensive endpoint.

In other terminals, watch:

```bash
kubectl get pods -w
kubectl get hpa -w
kubectl top pods
```

The exact outcome depends on available machine resources, metrics timing, request behavior, and the current cluster state. The configured maximum is five replicas, so the HPA cannot scale this Deployment beyond five Pods.

### Important note about port-forwarding

`kubectl port-forward service/...` selects a backing Pod for the forwarding session. It should not be treated as a production load balancer distributing each individual request evenly across every Pod. A long-lived port-forward can concentrate the test traffic on one selected Pod.

For a separate Service-access experiment, Minikube can expose the Service URL:

```bash
minikube service node-app-service --url
```

Use the returned URL as the target for `hey`. Compare the CPU readings across Pods rather than assuming perfectly even distribution. The `minikube service --url` experiment is a suggested follow-up; no result for it is recorded in this repository yet.

## 10. Stop and clean up

Delete the Kubernetes resources:

```bash
kubectl delete -f k8s/hpa.yaml
kubectl delete -f k8s/service.yaml
kubectl delete -f k8s/deployment.yaml
```

Stop Minikube:

```bash
minikube stop
```

Optionally delete the local cluster:

```bash
minikube delete
```

Remove the standalone Docker container if you created it:

```bash
docker stop my-container
docker rm my-container
```

## Experiment results

The observed outputs are saved in [`results/`](results/). The important recorded outcome:

- HPA initially reported `1%/50%` with 2 replicas.
- During load, it reported `102%/50%`.
- The Deployment increased from 2 to 4 replicas, then to 5.
- The HPA later reported `250%/50%` while already at the configured maximum of 5.
- A later `kubectl top pods` snapshot showed one Pod at `500m` CPU and the other four at low CPU readings.

The load test recorded 621 HTTP 200 responses and 247 client-side errors (36 EOF and 211 timeouts). It ran for 125.197 seconds. See [Experiment results](docs/experiment-results.md) for interpretation and limitations.

## Key concepts

| Component | Responsibility |
|---|---|
| Node.js | Runs the application code |
| Dockerfile | Instructions for building the image |
| Docker image | Packaged application and runtime environment |
| Container | Running instance of an image |
| Kubernetes | Orchestrates application workloads |
| Pod | Smallest deployable unit Kubernetes manages |
| Deployment | Maintains the desired number of Pod replicas |
| Service | Stable network endpoint for a group of matching Pods |
| Metrics Server | Supplies resource usage metrics such as CPU and memory |
| HPA | Adjusts the target workload's replica count based on metrics |

## Important production caveats

This repository is a learning lab. It does not include production-grade health probes, graceful shutdown handling, non-root container hardening, image signing, registry authentication, TLS ingress, persistent storage, secrets management, database scaling, or a multi-node production cluster.

Adding replicas does not automatically scale a database or other dependencies. Production capacity planning must consider the entire system, not only the Node.js Pods.

## Further reading

- Docker documentation: https://docs.docker.com/
- Kubernetes concepts: https://kubernetes.io/docs/concepts/
- Deployments: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
- Services: https://kubernetes.io/docs/concepts/services-networking/service/
- Horizontal Pod Autoscaler: https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/
- Resource management: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
- Minikube: https://minikube.sigs.k8s.io/docs/

## License

This project is provided for learning and reference. Add a license before inviting others to reuse the code.
