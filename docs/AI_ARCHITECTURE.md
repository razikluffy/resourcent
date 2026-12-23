# AI Architecture — ToolMate Assistant

## Design Principles
1. **Provider Independence**: Supports Google Gemini (`gemini-2.0-flash`), Groq (`llama-3.3-70b-versatile`), and a built-in deterministic **Rule-Based Bilingual Fallback** (`src/lib/ai/orchestrator.ts`).
2. **Five Specialized Tool Agents**:
   - **Inventory Agent**: `searchMachines`, `getAvailableMachines`, `prepareMachineEntry`
   - **Rental Agent**: `getActiveRentals`, `calculateRental`, `prepareReturn`
   - **Overdue Agent**: `getOverdueRentals`, `generateReminder`
   - **Financial Agent**: `getPendingPayments`, `getRevenueSummary`
   - **Maintenance Agent**: `getMaintenanceRecords`
3. **Zero Unconfirmed Writes**: Every mutating command (`add_machines`, `process_return`, `create_rental`) returns a `PendingConfirmation` payload. Data is only persisted when the user clicks `[Confirm]` (`/api/ai/confirm`), which writes an `AuditLog`.
4. **No AI Math**: All rental totals, late fees, and deposit refunds are computed deterministically in integer paise by `src/lib/engine/rental-calculator.ts`.
