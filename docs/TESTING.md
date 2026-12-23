# Testing Guide — ToolMate AI

## Automated Test Suite (Vitest)
Run all tests:
```bash
npm test
```

### Covered Scenarios (`tests/`)
1. `tests/rental-calculator.test.ts`:
   - Daily & hourly billing
   - Grace period handling
   - Advance payments & separate refundable security deposits
   - Prevention of double-charging overtime + late fees
2. `tests/rental-operations.test.ts`:
   - Duplicate & simultaneous rental prevention
   - Partial returns & automatic routing of damaged machines to maintenance
   - Owner vs Staff role permissions
3. `tests/ai-orchestrator.test.ts`:
   - Mandatory confirmation before AI write operations
   - Tamil & Tanglish command handling
   - Rule-based fallback when AI provider is offline/disabled
