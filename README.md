# GarageLedger

Vehicle maintenance, odometer readings, receipts, and ownership expense tracker.

## Overview

GarageLedger is a self-hostable garage tracker for vehicle owners who perform DIY service and use independent repair shops. It handles user-defined service intervals (e.g. oil change every 8,000 km or 6 calendar months), links multiple schedules to a single service entry, and forecasts maintenance based on both date and odometer thresholds.

### Features
- **Odometer Timeline Integrity**: Validates all readings chronologically; rejects readings that imply an impossible decreasing mileage.
- **Maintenance Forecasting**: Calculates next due milestones by date (calendar month clamping) and odometer reading at time of service.
- **Itemized Service Records**: Capture itemized parts and labour expenses with receipt attachment storage.
- **Reporting & CSV Export**: Detailed cost per kilometre and category breakdown with secure spreadsheet-safe CSV exports.

## Quick Start (Docker Compose)

1. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```

2. Start the application:
   ```bash
   docker compose up --build
   ```

3. Access the web interface:
   - URL: [http://localhost:3000](http://localhost:3000)
   - Owner Login: `garage@workshop.local` / `garage_ledger_owner_password`
