# Skip Icon Lookup Feature Proposal

## Overview

Add a "Skip Icon Lookup" column to the CSV and application to improve performance by skipping icon API calls for items that shouldn't have Wowhead icons (factions, titles, generic categories, etc.).

## Current Problem

The icon lookup system is making API calls for items that will never have valid Wowhead icons:
- **Faction names**: "Silverwing Sentinels", "Stormpike Guard", "Exodar"
- **Title categories**: "Private to Grand Marshal", "Scout to High Warlord"
- **Generic categories**: "Utility Items", "Weapons/Offhands", "Consumables/Enchants"
- **Quest summaries**: "Jenkins", "Scarab Lord"
- **Collection summaries**: "AQ40 reputation recipes", "Attunements/Keys"

This results in:
- Unnecessary API calls and rate limiting
- Console errors and warnings
- Slower performance
- Wasted proxy requests

## Proposed Solution

### 1. CSV Structure Update

Add a new column called `Skip Icons` as the 9th column (after Notes):

```csv
Slot,Name,Quality,Drop Type,Location,Details,Phase/Collection,Notes,Skip Icons
Helm,Spellweaver's Turban,Epic,Raid Boss,Upper Blackrock Spire,General Drakkisath,Phase 6 (Naxx),,FALSE
Faction,Silverwing Sentinels,N/A,Faction,PvP,Faction reputation,Phase 2 (PvE & PvP),,TRUE
Title,Jenkins,N/A,Title,Quest,UBRS Quest chain,Phase 1 (MC),,TRUE
```

### 2. Code Changes Required

#### A. Update CSV Import Parsing

```javascript
// In importCSV method around line 1860:
const item = {
    slot: (values[0] || '').trim(),
    name: (values[1] || '').trim(),
    quality: (values[2] || 'Common').trim(),
    dropType: (values[3] || '').trim(),
    location: (values[4] || '').trim(),
    details: (values[5] || '').trim(),
    collection: (values[6] || '').trim(),
    notes: (values[7] || '').trim(),
    skipIcons: (values[8] || 'FALSE').trim().toUpperCase() === 'TRUE' // NEW
};
```

#### B. Update Add Item Functionality

Add a checkbox to the "Add Item" row in the table:

```javascript
// In renderTable method, update the "Add new item" row:
<tr class="table-secondary">
    <td><input type="checkbox" disabled></td>
    <td><img src="https://wow.zamimg.com/images/wow/icons/medium/inv_misc_questionmark.jpg" alt="New Item" class="item-icon"></td>
    <td contenteditable="true" placeholder="Slot"></td>
    <td contenteditable="true" placeholder="Item Name"></td>
    <td>
        <select class="form-select table-quality-select">
            <option value="Poor">Poor</option>
            <option value="Common" selected>Common</option>
            <option value="Uncommon">Uncommon</option>
            <option value="Rare">Rare</option>
            <option value="Epic">Epic</option>
            <option value="Legendary">Legendary</option>
            <option value="Artifact">Artifact</option>
            <option value="Heirloom">Heirloom</option>
            <option value="N/A">N/A</option>
        </select>
    </td>
    <td contenteditable="true" placeholder="Drop Type"></td>
    <td contenteditable="true" placeholder="Location"></td>
    <td contenteditable="true" placeholder="Details"></td>
    <td contenteditable="true" placeholder="Collection"></td>
    <td contenteditable="true" placeholder="Notes"></td>
    <td class="text-center">
        <input type="checkbox" title="Skip icon lookup for this item">
    </td>
    <td class="text-center">
        <button class="btn btn-sm btn-success" onclick="tracker.addItemFromRow(this, '${charId}')">
            <i class="fas fa-plus"></i>
        </button>
    </td>
</tr>
```

#### C. Update addItemFromRow Method

```javascript
addItemFromRow(buttonElement, charId) {
    const row = buttonElement.closest('tr');
    const cells = row.querySelectorAll('td');
    
    const item = {
        slot: cells[2].textContent.trim(),
        name: cells[3].textContent.trim(),
        quality: cells[4].querySelector('select').value,
        dropType: cells[5].textContent.trim(),
        location: cells[6].textContent.trim(),
        details: cells[7].textContent.trim(),
        collection: cells[8].textContent.trim(),
        notes: cells[9].textContent.trim(),
        skipIcons: cells[10].querySelector('input[type="checkbox"]').checked // NEW
    };
    
    // ... rest of validation and adding logic
}
```

#### D. Update Icon Loading Logic

```javascript
// In getItemIcon method:
async getItemIcon(itemName, skipIcons = false) {
    if (!itemName || skipIcons) return 'inv_misc_questionmark'; // Early return if skipped
    
    const cleanName = itemName.toLowerCase().trim().replace(' (variant)', '');
    if (this.iconCache[cleanName]) {
        return this.iconCache[cleanName];
    }
    // ... rest of existing logic
}

// In loadAllIcons method, filter out items with skipIcons = true:
async loadAllIcons(charId, mode = 'missing') {
    const items = this.characters[charId].items.filter(item => 
        !item.skipIcons && // NEW: Don't try to load icons for skipped items
        (mode === 'all' || 
         (mode === 'missing' && !this.iconCache[item.name.toLowerCase().trim().replace(' (variant)', '')]) ||
         (mode === 'unmatched' && this.iconCache[item.name.toLowerCase().trim().replace(' (variant)', '')] === 'inv_misc_questionmark'))
    );
    // ... rest of existing logic
}
```

#### E. Update Table Headers

Add the new column header to the table:

```javascript
// In index.html, add new column header:
<th width="40" class="text-center">Skip Icons</th>
```

#### F. Update Sample CSV Download

```javascript
downloadSampleCSV() {
    const sampleData = [
        ['Slot', 'Name', 'Quality', 'Drop Type', 'Location', 'Details', 'Phase/Collection', 'Notes', 'Skip Icons'],
        ['Helm', 'Sample Helmet', 'Epic', 'Raid Boss', 'Molten Core', 'Ragnaros', 'Phase 1 (MC)', 'BiS item', 'FALSE'],
        ['Faction', 'Ironforge', 'N/A', 'Faction', 'Faction', 'City reputation', 'Phase 1 (MC)', 'Reputation grind', 'TRUE'],
        ['Title', 'Champion', 'N/A', 'Title', 'PvP', 'PvP ranking', 'Phase 2 (PvP)', 'PvP title', 'TRUE']
    ];
    
    // ... rest of CSV generation logic
}
```

## Benefits of This Approach

1. **Performance**: Dramatically reduces API calls by skipping non-items
2. **Logical**: Factions, titles, and generic categories shouldn't have item icons anyway
3. **Flexible**: Users can manually control which items to skip
4. **Backward Compatible**: Defaults to FALSE, so existing data works
5. **Future-Proof**: Easy to bulk-update the CSV with TRUE for all non-items

## CSV Update Strategy

You could bulk-update your existing CSV to set `Skip Icons = TRUE` for:
- Any item where `Slot = "Faction"`
- Any item where `Slot = "Title"` 
- Any item where `Slot = "Quest"`
- Any item where `Name` contains category words like "recipes", "attunements", etc.

This would immediately eliminate 90% of the failed API calls you're seeing in the console.

## Implementation Priority

**High Priority** - This would solve the current performance issues and API rate limiting problems immediately while providing a logical separation between actual items and metadata entries.

## Current Console Error Analysis

The errors we're seeing are mostly expected behavior. The system is:
- ✅ Detecting rate limits and adapting
- ✅ Trying multiple proxies  
- ✅ Falling back to semantic icons
- ✅ Successfully finding some real item icons
- ✅ Not crashing or breaking the app

The "failures" are largely on items that shouldn't have Wowhead icons anyway (faction names, generic categories, etc.). The system is working correctly by falling back to appropriate semantic icons for these cases, but we can eliminate the unnecessary API calls entirely with this feature.
