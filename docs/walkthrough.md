# Full walkthrough

This is the step-by-step version of the README.

## A. Create and run the Node application

```bash
mkdir docker-kubernetes-demo
cd docker-kubernetes-demo
npm init -y
npm install express
```

Create `server.js` with two endpoints:

- `GET /` returns a small JSON response and the container hostname.
- `GET /work` performs 100 million square-root calculations to create a CPU-intensive workload.

Run locally:

```bash
node server.js
```

Test:

```bash
curl http://localhost:3000/
curl http://localhost:3000/work
```

## B. Build and run with Docker

Create the Dockerfile and `.dockerignore` in the repository root.

```bash
docker build -t my-node-app:v1 .
docker run -d -p 3000:3000 --name my-container my-node-app:v1
```

Check the running container:

```bash
docker ps
docker logs my-container
```

Test `http://localhost:3000/`.

Stop and remove the standalone container before reusing host port 3000:

```bash
docker stop my-container
docker rm my-container
```

## C. Start Kubernetes locally

```bash
minikube start --driver=docker
minikube image load my-node-app:v1
```

The image load command makes the locally built image available inside Minikube. This avoids needing to publish the image to a registry for this local exercise.

## D. Apply the manifests

```bash
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
```

Check the resources:

```bash
kubectl get deployments
kubectl get pods
kubectl get services
```

Forward local port 3000 to Service port 80:

```bash
kubectl port-forward service/node-app-service 3000:80
```

Test:

```bash
curl http://localhost:3000/
```

## E. Enable metrics and autoscaling

```bash
minikube addons enable metrics-server
```

Wait until metrics are available:

```bash
kubectl top pods
```

Apply HPA:

```bash
kubectl apply -f k8s/hpa.yaml
kubectl get hpa
```

## F. Run the load test

Keep the port-forward running in one terminal. In another terminal:

```bash
hey -z 2m -c 50 http://localhost:3000/work
```

Watch in other terminals:

```bash
kubectl get pods -w
kubectl get hpa -w
kubectl top pods
```

Save terminal output if repeating the experiment:

```bash
kubectl get hpa -w | tee results/hpa-watch-new.txt
```

Press Ctrl+C to stop a watch command.

## G. Clean up

```bash
kubectl delete -f k8s/hpa.yaml
kubectl delete -f k8s/service.yaml
kubectl delete -f k8s/deployment.yaml
minikube stop
```
