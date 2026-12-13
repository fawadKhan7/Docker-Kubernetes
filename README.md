# Kubernetes scaled this Node app from 2 pods to 5

We put a small Express app in Docker, ran it on Minikube, and fired a CPU load test at it. The Horizontal Pod Autoscaler added pods until it hit the cap. The logs are in [`results/`](results/). The app and cluster config are the other files in this repo.

## What we used

- Express (`server.js`) — `/work` runs 100 million square roots so the CPU actually moves
- Docker image `my-node-app:v1`
- Minikube, kubectl, and Metrics Server
- Deployment, Service, and HPA in `k8s/`
- [`hey`](https://github.com/rakyll/hey) to generate the load

The autoscaler was set to stay between **2 and 5** pods and to aim for **50%** of a `100m` CPU request. Each container was capped at `500m` CPU.

## How we tested

```bash
kubectl port-forward service/node-app-service 3000:80
hey -z 2m -c 50 http://localhost:3000/work
```

Alongside that: `kubectl get hpa -w`, `kubectl get pods -w`, and `kubectl top pods`.

## Results

The autoscaler saw CPU jump past the target and took the deployment from 2 pods to 5.

| Moment | CPU vs 50% target | Pods |
| --- | --- | ---: |
| Idle | 1% | 2 |
| Load hits | 102% | 2 |
| Scaling | 102% | 4 |
| At the cap | 102% | 5 |
| Still hot | 250% | 5 |

`hey` ran for **125 seconds**:

- **621** responses returned `200`
- **211** timed out waiting for headers
- **36** connections dropped (`EOF`)
- Average **2.9s**, slowest **19.4s**, about **6.9** requests/sec

New pods showed up as `Pending`, then `ContainerCreating`, then `Running`. One pod sat on the **500m** CPU limit. The other four were nearly idle (`1m`–`4m`). Traffic went through `kubectl port-forward`, which stays on one pod, so the new replicas started and that one pod kept the load.

Raw output:

- [`results/hpa-watch.txt`](results/hpa-watch.txt)
- [`results/pod-watch.txt`](results/pod-watch.txt)
- [`results/kubectl-top-pods.txt`](results/kubectl-top-pods.txt)
- [`results/load-test-hey.txt`](results/load-test-hey.txt)
