# Shiva Shanmuga Trader - Wholesale Order Management System

Wholesale order, inventory, catalog, and GST invoicing management application for **Shiva Shanmuga Trader** (Agarbatti / Incense Sticks & Fragrance Wholesale).

---

## 🔑 Login & Access Credentials

### 1. Admin Account (Full Management Access)
- **Email:** `sp0577016@gmail.com`  *(or any email containing `admin`, e.g., `admin@agarbatti.com`)*
- **Password:** `admin123`
- **Role:** `Admin`
- **Capabilities:**
  - Complete Product Catalog & Pricing Management (HSN Codes, Tax rates 5%/12%/18%, Net Rate, Base Rate, Box & Outer packing counts)
  - Master City & Wholesale Shop Management (Add, view, and organize retail outlets by city)
  - Order Processing & Status Tracking (Pending, Approved, In Transit, Delivered, Cancelled)
  - Tax Invoicing & Printable GST Bill Generation with Amount in Words, GST breakdown, and download/print features
  - Real-time Revenue & Shop Performance Metrics

### 2. Employee / Sales Representative Account
- **Email:** `prakash@gmail.com` *(or any registered staff email, e.g., `sales@agarbatti.com`)*
- **Password:** `employee123`
- **Role:** `Employee`
- **Capabilities:**
  - Select City & Retail Shop for order booking
  - Live product search & quick order entry with Scheme / Free pack incentives
  - Auto-calculating Taxable Base Amount, CGST/SGST breakdown, and Final Payable Amount
  - Order history tracking and submission to the backend

> **Note on Registration:**  
> When registering a new user via the registration screen, choosing **"Admin"** role or using `sp0577016@gmail.com` (or any email containing `admin`) automatically grants administrator privileges.

---

## 🛠️ Tech Stack

- **Backend:** Java 17+, Spring Boot 3, Spring Data JPA, Hibernate, PostgreSQL
- **Frontend:** React 18, Vite, CSS3 (Light Sandalwood & Amber Agarbatti Theme), Canvas-Confetti
- **Database:** PostgreSQL (`orderdb`), with fallback H2 in-memory option

---

## 🚀 Getting Started

### 1. Backend Setup (Spring Boot)
1. Ensure PostgreSQL is running on `localhost:5432` with a database named `orderdb` (username: `postgres`, password: `postgres`).
2. Navigate to the backend directory:
   ```bash
   cd backend
   ```
3. Run the Spring Boot application:
   ```bash
   ./mvnw spring-boot:run
   ```
   *(or `mvnw.cmd spring-boot:run` on Windows)*
4. Backend API will run on `http://localhost:8080`.

### 2. Frontend Setup (React + Vite)
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Access the web application at `http://localhost:5173`.
