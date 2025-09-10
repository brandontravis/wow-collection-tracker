# WoW Collection Tracker

A web-based collection tracker for World of Warcraft items, built specifically for tracking BIS (Best in Slot) gear, tier sets, and other collectibles on AzerothCore servers.

## Features

- 📊 **Multi-Character Support**: Track collections for multiple characters with tabbed interface
- ✅ **Collection Tracking**: Check off items as collected with visual progress indicators
- 🔍 **Advanced Filtering**: Filter by slot, quality, collection, and search terms
- 📈 **Progress Tracking**: Visual progress bars and statistics for each character
- 🎨 **Quality Highlighting**: Items highlighted by quality (Epic, Rare, Uncommon) similar to in-game
- 🌙 **Dark Mode**: Toggle between light and dark themes
- 💾 **Local Storage**: All data saved locally in browser (no database required)
- ➕ **Add/Remove Items**: Add custom items or remove items on the fly
- 📋 **CSV Import**: Automatically loads from your CSV data file

## Installation

1. Place the `wow-collection-tracker` folder in your AzerothCore server directory
2. Ensure your `Mage_BIS_Tier_Tracker2.csv` file is in the server root directory
3. Run the start server script:

```bash
cd wow-collection-tracker/scripts
start-server.bat
```

4. Open your browser to: http://localhost:8081

## Usage

### Character Management
- Click **+ Character** to add new characters
- Switch between characters using the tabs
- Remove characters by clicking the × on their tab (except main character)

### Item Tracking
- Check the ✓ box next to items you've collected
- Use filters to find specific items quickly
- Sort columns by clicking on headers
- Add custom items with **+ Item** button

### Data Management
- All collection data is stored in your browser's local storage
- Data persists between sessions
- Each character has independent collection tracking

## File Structure

```
wow-collection-tracker/
├── public/
│   ├── index.html          # Main application page
│   ├── styles.css          # Styling (matches Nathan Handley calculator theme)
│   ├── app.js              # Main application logic
│   ├── router.php          # PHP routing
│   └── api/
│       └── csv-data.php    # CSV data endpoint
├── scripts/
│   └── start-server.bat    # Server startup script
└── README.md               # This file
```

## Customization

The tracker is designed to work with your existing CSV structure. It automatically:
- Parses your CSV headers and maps them to the appropriate columns
- Handles quality-based highlighting (Epic = Purple, Rare = Blue, etc.)
- Creates phase/collection badges for easy identification
- Maintains the same visual style as the Nathan Handley AH bot calculator

## Technical Details

- **Frontend**: Vanilla JavaScript with Bootstrap 5
- **Backend**: PHP (minimal, just for CSV serving)
- **Storage**: Browser localStorage (no database required)
- **Port**: 8081 (to avoid conflicts with AH bot calculator on 8080)
- **Dependencies**: None (uses CDN for Bootstrap)

## Compatibility

- Works alongside the Nathan Handley AH bot calculator without conflicts
- Compatible with all modern browsers
- Responsive design works on desktop and mobile
- No database connection required
