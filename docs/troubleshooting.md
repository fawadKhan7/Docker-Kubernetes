# Troubleshooting notes

## `ImagePullBackOff` or `ErrImagePull`

The image may not be available inside Minikube.

Rebuild and load it:

```bash
docker build -t my-node-app:v1 .
minikube image load my-node-app:v1
```

Check that the Deployment references exactly `my-node-app:v1` and uses:

```yaml
imagePullPolicy: IfNotPresent
```

## Pods stay Pending

Inspect the Pod:

```bash
kubectl describe pod POD_NAME
kubectl get events --sort-by=.metadata.creationTimestamp
```

Possible causes include insufficient node resources, scheduling constraints, or image/runtime issues. Read the Events section rather than guessing.

## `kubectl top pods` says metrics are unavailable

Enable Metrics Server:

```bash
minikube addons enable metrics-server
```

Wait for it to become ready:

```bash
kubectl get pods -n kube-system
kubectl top nodes
kubectl top pods
```

Metrics may take a short time to become available after startup.

## HPA displays `<unknown>` for CPU

Check:

```bash
kubectl describe hpa node-app-hpa
kubectl top pods
kubectl get pods
```

The HPA needs resource metrics and CPU requests on the target containers. This project's Deployment defines a CPU request.

## HPA does not scale up

Check all of the following:

```bash
kubectl get hpa
kubectl describe hpa node-app-hpa
kubectl top pods
kubectl get deployment node-app
kubectl get events --sort-by=.metadata.creationTimestamp
```

Possible explanations:

- CPU has not exceeded the target long enough for a scaling decision.
- Metrics are not available or are stale.
- The Deployment is already at `maxReplicas`.
- The load is not reaching the Pods you expect.
- The local machine or cluster is constrained.

## One Pod is busy while others are idle

Inspect the traffic path. A `kubectl port-forward service/...` session selects a backing Pod; it should not be assumed to distribute all forwarded requests evenly.

Try the Minikube Service URL as a separate experiment:

```bash
minikube service node-app-service --url
```

Then send the load to the returned URL and inspect all Pods with:

```bash
kubectl top pods
```

Record the result before drawing a conclusion.

## Port 3000 is already in use

Stop the local Node process or Docker container using the port. Alternatively, use a different local port:

```bash
kubectl port-forward service/node-app-service 3001:80
```

Then access `http://localhost:3001`.

## Load test reports EOF or timeouts

The `/work` endpoint intentionally performs a large amount of synchronous CPU work. With 50 concurrent clients, requests can take a long time and exceed client timeouts. This is expected to be possible in this stress test.

Reduce concurrency to compare:

```bash
hey -z 60s -c 5 http://localhost:3000/work
```

Do not treat a successful load test as proof of production readiness.
