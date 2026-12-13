# Experiment results and interpretation

This document preserves the terminal measurements captured during the learning session. The raw outputs are in the `results/` directory.

## 1. Load test

Command:

```bash
hey -z 2m -c 50 http://localhost:3000/work
```

Observed:

| Metric | Result |
|---|---:|
| Reported duration | 125.1970 seconds |
| Fastest response | 0.0977 seconds |
| Average response | 2.9148 seconds |
| Slowest response | 19.3546 seconds |
| Reported requests/second | 6.9331 |
| HTTP 200 responses | 621 |
| EOF errors | 36 |
| Client timeout errors | 211 |

The output's requests-per-second figure includes the attempted load represented by the tool's run, while the status distribution separately reports 621 successful responses. Do not interpret 621 as the total number of attempts.

The errors show that this intentionally CPU-heavy endpoint struggled under the generated concurrency. A timeout means the client did not receive response headers before its timeout expired. EOF means the connection ended unexpectedly before a complete response was received.

These are observations from this run, not a benchmark of Node.js, Docker, Kubernetes, or production capacity.

## 2. HPA observations

The captured HPA watch showed:

| Captured HPA target | Minimum | Maximum | Replicas shown |
|---|---:|---:|---:|
| `1%/50%` | 2 | 5 | 2 |
| `102%/50%` | 2 | 5 | 2 |
| `102%/50%` | 2 | 5 | 4 |
| `102%/50%` | 2 | 5 | 5 |
| `250%/50%` | 2 | 5 | 5 |

This is evidence that the HPA observed CPU utilization above its 50% target and increased the Deployment replica count from 2 to 4 and then 5.

The configured maximum was 5, so the HPA did not go beyond five replicas even while the reported CPU target remained above the target.

The HPA is not triggered by a hard-coded number of website visitors. It reacts to configured metrics. In this lab, CPU utilization is the metric.

## 3. Pod lifecycle observations

The Pod watch showed the original two Pods, followed by additional Pods entering `Pending`, then `ContainerCreating`, and finally `Running`.

This is the expected high-level lifecycle when Kubernetes creates new Pods and starts their containers.

A Pod may briefly be Pending while Kubernetes schedules it. ContainerCreating indicates the container is being prepared and started.

## 4. CPU and memory snapshot

A later `kubectl top pods` snapshot showed:

| Pod suffix | CPU | Memory |
|---|---:|---:|
| `4l5lz` | 3m | 12Mi |
| `6r52h` | 500m | 19Mi |
| `8jbss` | 4m | 12Mi |
| `d9d2z` | 3m | 12Mi |
| `jwp4c` | 1m | 12Mi |

One Pod was using 500m, which matches the CPU limit configured in the Deployment. The other four Pods had low CPU usage at the moment of this snapshot.

The HPA watch and `kubectl top pods` output were captured at different points in the experiment. They are not guaranteed to represent the exact same instant.

## 5. Important traffic-distribution lesson

The load test targeted:

```text
http://localhost:3000/work
```

The application was exposed using:

```bash
kubectl port-forward service/node-app-service 3000:80
```

Port-forwarding to a Service selects a backing Pod for the forwarding session. It should not be assumed to behave like a normal external load balancer distributing every request evenly across all Pods.

This is a plausible explanation for the uneven CPU snapshot, but the captured output alone does not prove the exact cause.

A follow-up experiment was proposed using:

```bash
minikube service node-app-service --url
```

No results from that follow-up experiment have been captured yet. Do not present it as completed.

## 6. What this experiment proves

It demonstrates that:

1. The Node.js workload was running in Kubernetes Pods.
2. Metrics were available to the HPA.
3. CPU utilization rose above the configured target.
4. The HPA increased the Deployment from 2 replicas to 4 and then 5.
5. The configured maximum of 5 replicas was respected.
6. `kubectl top pods` exposed per-Pod CPU and memory measurements.

## 7. What this experiment does not prove

It does not prove:

- that five Pods always produce five times the throughput;
- that traffic was evenly distributed;
- that the service can handle a particular number of real users;
- that the database or other dependencies can scale with the application;
- that the setup is production-ready;
- that every error was caused exclusively by CPU saturation.

The experiment is a learning demonstration, not a controlled performance benchmark.
