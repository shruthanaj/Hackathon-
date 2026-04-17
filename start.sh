#!/bin/bash
echo ""
echo "========================================="
echo "  GigRakshak Phase 2 — Starting Up"
echo "========================================="
echo ""

cd "$(dirname "$0")"

echo "[1/3] Installing backend dependencies..."
cd backend && npm install --silent
if [ $? -ne 0 ]; then echo "ERROR: Backend npm install failed"; exit 1; fi

echo "[2/3] Installing frontend dependencies..."
cd ../frontend && npm install --silent
if [ $? -ne 0 ]; then echo "ERROR: Frontend npm install failed"; exit 1; fi

echo "[3/3] Starting servers..."
cd ..

# Start backend
node backend/server.js &
BACKEND_PID=$!
sleep 2

# Start frontend
cd frontend && npm start &
FRONTEND_PID=$!

echo ""
echo "========================================="
echo "  Servers running!"
echo ""
echo "  Worker App   → http://localhost:3000"
echo "  Admin Portal → http://localhost:3000/admin"
echo "  API Health   → http://localhost:5000/api/health"
echo ""
echo "  WORKER LOGIN:"
echo "    Phone: 9876543210 / Password: demo123"
echo ""
echo "  ADMIN LOGIN (go to /admin first):"
echo "    Email: admin@gigrakshak.com"
echo "    Password: admin123"
echo "========================================="
echo ""
echo "Press Ctrl+C to stop both servers."
wait $BACKEND_PID $FRONTEND_PID
