# bible-dataset

A dataset of Bible translations in multiple languages.

## Installation

```bash
bun install
```

## Usage

Generate a catalog of available Bible translations:

```bash
bun run get-catalog
```

Download Bible translations:

```bash
bun run get-bible
```

This will prompt you to select which translations to download. The Bible data is saved to `data/bible/{translation-id}.json`.

Note: Fetching is intentionally sequential to respect the server.

## Data Source

Data sourced from [alkitab.me](https://alkitab.me).
