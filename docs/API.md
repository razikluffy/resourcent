# API Reference — ToolMate AI (v1)

The FastAPI backend automatically generates interactive **OpenAPI 3.1** documentation:
- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI JSON**: `http://localhost:8000/openapi.json`

## Authentication
- **Production (Supabase Auth)**: Send `Authorization: Bearer <supabase_access_token>` on all protected routes.
- **Local Demo Mode** (when `SUPABASE_URL` is unset): Optionally send `X-Demo-Role: owner` or `X-Demo-Role: staff` (defaults to `owner`).

---

## Endpoints (`/api/v1`)

### Health & Auth
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Service health & mode check | Public |
| `GET` | `/api/v1/auth/me` | Current authenticated user & role | Authenticated |
| `GET` | `/api/v1/settings` | Shop profile, pricing rules, AI config, audit logs | Authenticated |
| `PATCH` | `/api/v1/settings` | Update pricing rules or AI settings | **Owner only** |

### Dashboard & Reports
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard` | KPIs, 7-day revenue chart, overdue & recent rentals | Authenticated |
| `GET` | `/api/v1/reports/revenue` | Revenue, collections, outstanding & deposit totals | **Owner only** |
| `GET` | `/api/v1/reports/stock` | Full machine inventory report | **Owner only** |

### Inventory (Machines & Spare Parts)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/machines` | List/filter machines (`status`, `category_id`, `q`) & spare parts | Authenticated |
| `POST` | `/api/v1/machines` | Add single or multiple machines with auto asset codes | Authenticated |
| `POST` | `/api/v1/machines/bulk` | Bulk stock entry with sequential asset IDs | Authenticated |
| `PATCH` | `/api/v1/machines/{machine_id}` | Update machine rates, status, location, or notes | Authenticated |

### Customers
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/customers` | Search customers (`q`, `pending=true`) | Authenticated |
| `POST` | `/api/v1/customers` | Register customer (blocks duplicate mobile numbers with `409`) | Authenticated |

### Rentals & Returns
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/rentals` | List/filter rentals (`status`, `q`) | Authenticated |
| `GET` | `/api/v1/rentals/overdue` | List unreturned/overdue rentals (`filter=due_today\|1d\|3d\|7d\|30d\|all`) | Authenticated |
| `POST` | `/api/v1/rentals/calculate` | Deterministic integer-paise rental & deposit calculation | Authenticated |
| `POST` | `/api/v1/rentals` | Transaction-safe rental creation (blocks double-booking with `409`) | Authenticated |
| `POST` | `/api/v1/rentals/{rental_id}/return` | Partial/full return, damage charges, deposit refund, auto-maintenance | Authenticated |
| `POST` | `/api/v1/rentals/{rental_id}/extend` | Extend expected return date | Authenticated |

### Payments & Maintenance
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/payments` | List payments & customers with outstanding balance | Authenticated |
| `POST` | `/api/v1/payments` | Record payment (Cash, UPI, Bank Transfer, Credit) | Authenticated |
| `GET` | `/api/v1/maintenance` | Maintenance records & per-machine profitability / recovery % | Authenticated |
| `POST` | `/api/v1/maintenance` | Log repair record & update machine status | Authenticated |
| `PATCH` | `/api/v1/maintenance/{record_id}` | Mark repair completed & return machine to `available` | Authenticated |

### LangGraph AI Assistant
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/assistant/chat` | English/Tamil/Tanglish query; returns data or confirmation draft | Authenticated |
| `POST` | `/api/v1/assistant/confirm` | Execute human-confirmed write action (`add_machines`, `process_return`) | Authenticated |
