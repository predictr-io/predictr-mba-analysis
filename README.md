# Predictr Market Basket Analysis

GitHub Action to create and manage Market Basket Analysis (MBA) in Predictr.io. Discover association rules and product relationships from transaction data.

## Features

- **Idempotent operation**: Check if analysis already exists before creating
- **Flexible model fitting**: Choose to fit models immediately or defer
- **Association rule discovery**: Find patterns like "customers who buy X also buy Y"
- **Comprehensive validation**: Input validation with clear error messages
- **Detailed logging**: Comprehensive feedback during execution

## Usage

### Basic Example

```yaml
- name: Create Market Basket Analysis
  uses: predictr-io/predictr-mba-analysis@v0
  with:
    api-key: ${{ secrets.PREDICTR_API_KEY }}
    organisation: my-company
    analysis-name: product-recommendations
    connection-id: ${{ secrets.CONNECTION_ID }}
    table-name: TRANSACTIONS
    basket-identifier-column: ORDER_ID
    item-identifier-column: PRODUCT_NAME
    frequency-threshold: 0.05
```

### Advanced Example with Filters

```yaml
- name: Create MBA with Store Filter
  uses: predictr-io/predictr-mba-analysis@v0
  with:
    api-key: ${{ secrets.PREDICTR_API_KEY }}
    organisation: my-company
    analysis-name: store-123-basket-analysis
    connection-id: ${{ secrets.CONNECTION_ID }}
    table-name: TRANSACTION_ITEMS
    schema-name: RETAIL
    basket-identifier-column: TRANSACTION_ID
    item-identifier-column: PRODUCT_ID
    frequency-threshold: 0.02
    table-filter: '[{"feature": "STORE_ID", "operator": "EQ", "value": "123"}]'
    model-build-infra: l
```

### Using Outputs

```yaml
- name: Create MBA
  id: mba
  uses: predictr-io/predictr-mba-analysis@v0
  with:
    api-key: ${{ secrets.PREDICTR_API_KEY }}
    organisation: my-company
    analysis-name: my-mba
    connection-id: ${{ secrets.CONNECTION_ID }}
    table-name: ORDERS
    basket-identifier-column: ORDER_ID
    item-identifier-column: PRODUCT

- name: Use Outputs
  run: |
    echo "Analysis ID: ${{ steps.mba.outputs.analysis-id }}"
    echo "Model ID: ${{ steps.mba.outputs.model-id }}"
    echo "Rules Found: ${{ steps.mba.outputs.rule-count }}"
```

## Inputs

### Required Inputs

| Input | Description |
|-------|-------------|
| `api-key` | Predictr.io API key for authentication |
| `organisation` | Organisation name in Predictr.io |
| `analysis-name` | Unique name for the MBA analysis |
| `connection-id` | Database connection ID in Predictr.io |
| `table-name` | Name of the table containing transaction data |
| `basket-identifier-column` | Column identifying baskets/transactions (e.g., ORDER_ID) |
| `item-identifier-column` | Column identifying items/products |
| `frequency-threshold` | Minimum support threshold for rules (0.0-1.0, default: 0.01) |

### Optional Parameters

| Input | Description | Default |
|-------|-------------|---------|
| `api-endpoint` | Predictr.io API endpoint | `api.predictr.io` |
| `schema-name` | Database schema name | - |
| `table-filter` | JSON array of filter conditions | - |
| `fail-if-exists` | Fail if analysis exists | `false` |
| `fit-model` | Immediately fit a model | `true` |
| `model-build-infra` | Build infrastructure: s, m, l, xl, xxl | `m` |

## Outputs

| Output | Description |
|--------|-------------|
| `analysis-id` | ID of the created or existing analysis |
| `analysis-exists` | Whether the analysis already existed |
| `model-id` | ID of the fitted model (if fit-model was true) |
| `rule-count` | Number of association rules discovered |

## Understanding Market Basket Analysis

MBA discovers association rules showing which items are frequently purchased together. Key metrics:

- **Support**: How often items appear together (frequency_threshold controls minimum)
- **Confidence**: Likelihood of buying item Y when buying item X
- **Lift**: How much more likely Y is purchased when X is purchased vs. random

### Example Rules

```
{milk, bread} → {butter}
- Support: 0.05 (5% of transactions)
- Confidence: 0.8 (80% of milk+bread buyers also buy butter)
- Lift: 2.0 (2x more likely than random)
```

## Table Filter Format

```json
[
  {
    "feature": "STORE_ID",
    "operator": "EQ",
    "value": "123"
  }
]
```

## Authentication

Store your API key as a GitHub secret:
1. Repository Settings → Secrets → Actions
2. Create `PREDICTR_API_KEY`
3. Use: `${{ secrets.PREDICTR_API_KEY }}`

## License

MIT

## Contributing

Issues and PRs welcome at https://github.com/predictr-io/predictr-mba-analysis
