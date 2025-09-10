// WoW Collection Tracker JavaScript
class CollectionTracker {
    constructor() {
        this.characters = {};
        this.currentCharacter = 'main';
        this.csvData = [];
        this.sortColumn = '';
        this.sortDirection = 'asc';
        
        this.init();
    }

    init() {
        console.log('CollectionTracker initializing...');
        this.loadData();
        this.loadCSVData();
        this.bindEvents();
        this.setupTheme();
        this.loadCustomTagColors();
        this.initializeColumnTags();
        this.renderCharacterTabs();
        // Delay table rendering until after column tags are fully initialized
        setTimeout(() => {
            this.renderTable(this.currentCharacter);
            this.updateProgress(this.currentCharacter);
        }, 100);
        console.log('CollectionTracker initialized successfully');
        
        // Make sure the tracker is globally available
        window.tracker = this;
        console.log('Global tracker object:', window.tracker);
    }

    // Data Management
    loadData() {
        const saved = localStorage.getItem('wowCollectionTracker');
        if (saved) {
            const data = JSON.parse(saved);
            this.characters = data.characters || {};
            this.currentCharacter = data.currentCharacter || 'main';
        }
        
        // Ensure main character exists
        if (!this.characters[this.currentCharacter]) {
            this.characters[this.currentCharacter] = {
                name: 'Main Character',
                collected: {},
                customItems: []
            };
        }
    }

    saveData() {
        const data = {
            characters: this.characters,
            currentCharacter: this.currentCharacter
        };
        localStorage.setItem('wowCollectionTracker', JSON.stringify(data));
    }

    // CSV Data Loading
    loadCSVData() {
        // Start with empty state - users can import data via bulk import
        this.csvData = [];
        
        this.populateFilters();
        this.renderTable(this.currentCharacter);
    }

    parseCSV(csvText) {
        const lines = csvText.split('\n');
        const headers = lines[0].split(',').map(h => h.trim());
        this.csvData = [];

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const values = this.parseCSVLine(line);
            if (values.length >= headers.length) {
                const item = {};
                headers.forEach((header, index) => {
                    const key = this.normalizeHeaderKey(header);
                    item[key] = values[index] ? values[index].trim() : '';
                });
                
                if (item.name) {
                    this.csvData.push(item);
                }
            }
        }
    }

    parseCSVLine(line) {
        const values = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                values.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        
        values.push(current);
        return values;
    }

    normalizeHeaderKey(header) {
        const keyMap = {
            'Slot': 'slot',
            'Name': 'name',
            'Quality': 'quality',
            'Drop Type': 'dropType',
            'Location': 'location',
            'Details': 'details',
            'Phase/Collection': 'collection',
            'Notes': 'notes'
        };
        return keyMap[header] || header.toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    // Character Management
    addCharacter() {
        const nameInput = document.getElementById('characterNameInput');
        const name = nameInput.value.trim();
        
        if (!name) {
            alert('Please enter a character name');
            return;
        }
        
        const charId = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (this.characters[charId]) {
            alert('Character already exists');
            return;
        }
        
        this.characters[charId] = {
            name: name,
            collected: {},
            customItems: []
        };
        
        this.saveData();
        this.renderCharacterTabs();
        this.switchToCharacter(charId);
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('addCharacterModal'));
        modal.hide();
        nameInput.value = '';
    }

    clearTab(charId) {
        const charName = charId === 'main' ? 'Main Character' : this.characters[charId]?.name || charId;
        
        // Ensure character exists
        if (!this.characters[charId]) {
            alert(`Character "${charName}" not found.`);
            return;
        }
        
        // Get current data for confirmation
        const character = this.characters[charId];
        const customItems = character.customItems || [];
        const hiddenItems = JSON.parse(localStorage.getItem(`hiddenItems_${charId}`) || '[]');
        const collectedItems = character.collected || {};
        
        let message = `Are you sure you want to clear all data for "${charName}"?\n\nThis will:\n`;
        
        if (customItems.length > 0) {
            message += `• Delete ${customItems.length} custom item(s)\n`;
        }
        if (hiddenItems.length > 0) {
            message += `• Restore ${hiddenItems.length} hidden item(s)\n`;
        }
        if (Object.keys(collectedItems).length > 0) {
            message += `• Clear collection status for ${Object.keys(collectedItems).length} item(s)\n`;
        }
        
        if (customItems.length === 0 && hiddenItems.length === 0 && Object.keys(collectedItems).length === 0) {
            message += `• No data to clear\n`;
        }
        
        message += `\nThis action cannot be undone!`;
        
        if (confirm(message)) {
            // Clear all data for this character
            this.clearCharacterData(charId);
            
            // Refresh the table and progress
            this.renderTable(charId);
            this.updateProgress(charId);
            this.populateFilterOptions(charId);
            
            alert(`Successfully cleared all data for "${charName}"`);
        }
    }

    clearCharacterData(charId) {
        // Clear in-memory data
        if (this.characters[charId]) {
            this.characters[charId].customItems = [];
            this.characters[charId].collected = {};
        }
        
        // Clear localStorage data
        localStorage.removeItem(`customItems_${charId}`);
        localStorage.removeItem(`hiddenItems_${charId}`);
        localStorage.removeItem(`collectedItems_${charId}`);
        
        // Save the updated in-memory data
        this.saveData();
    }

    removeCharacter(charId) {
        if (charId === 'main') {
            alert('Cannot remove the main character');
            return;
        }
        
        if (confirm('Are you sure you want to remove this character?')) {
            delete this.characters[charId];
            
            if (this.currentCharacter === charId) {
                this.currentCharacter = 'main';
            }
            
            this.saveData();
            this.renderCharacterTabs();
            this.switchToCharacter(this.currentCharacter);
        }
    }

    switchToCharacter(charId) {
        this.currentCharacter = charId;
        this.saveData();
        this.renderTable(charId);
        this.updateProgress(charId);
    }

    renderCharacterTabs() {
        const tabContainer = document.getElementById('characterTabs');
        const tabContent = tabContainer.parentElement.querySelector('.tab-content');
        
        tabContainer.innerHTML = '';
        tabContent.innerHTML = '';
        
        Object.keys(this.characters).forEach((charId, index) => {
            const char = this.characters[charId];
            const isActive = charId === this.currentCharacter;
            const isMain = charId === 'main';
            
            // Create tab
            const tabLi = document.createElement('li');
            tabLi.className = 'nav-item';
            tabLi.setAttribute('role', 'presentation');
            
            const tabButton = document.createElement('button');
            tabButton.className = `nav-link ${isActive ? 'active' : ''}`;
            tabButton.id = `tab-${charId}`;
            tabButton.setAttribute('data-bs-toggle', 'tab');
            tabButton.setAttribute('data-bs-target', `#pane-${charId}`);
            tabButton.setAttribute('type', 'button');
            tabButton.setAttribute('role', 'tab');
            tabButton.onclick = () => this.switchToCharacter(charId);
            
            tabButton.innerHTML = `
                ${char.name}
                ${!isMain ? `<span class="character-close ms-2" onclick="event.stopPropagation(); removeCharacter('${charId}')">&times;</span>` : ''}
            `;
            
            tabLi.appendChild(tabButton);
            tabContainer.appendChild(tabLi);
            
            // Create tab pane
            const tabPane = this.createTabPane(charId, isActive);
            tabContent.appendChild(tabPane);
        });
        
        // Make removeCharacter available globally
        window.removeCharacter = (charId) => this.removeCharacter(charId);
        
        // Setup add item buttons for all characters
        this.setupAddItemButtons();
        
        // Populate column tags for all characters after tabs are rendered
        Object.keys(this.characters).forEach(charId => {
            this.populateColumnTags(charId, 'collection');
            this.populateColumnTags(charId, 'dropType');
            this.populateColumnTags(charId, 'location');
        });
    }

    setupAddItemButtons() {
        // Setup buttons for main character (from HTML)
        document.getElementById('addItemBtn')?.addEventListener('click', () => {
            this.addItem();
        });
        
        // Setup buttons for dynamic characters
        Object.keys(this.characters).forEach(charId => {
            const addBtn = document.getElementById(`addItemBtn-${charId}`);
            
            if (addBtn) {
                // Remove existing listeners to prevent duplicates
                addBtn.replaceWith(addBtn.cloneNode(true));
                const newAddBtn = document.getElementById(`addItemBtn-${charId}`);
                newAddBtn.addEventListener('click', () => {
                    // Switch to this character and add item
                    this.switchToCharacter(charId);
                    this.addItem();
                });
            }
        });
    }

    createTabPane(charId, isActive) {
        const pane = document.createElement('div');
        pane.className = `tab-pane fade ${isActive ? 'show active' : ''}`;
        pane.id = `pane-${charId}`;
        pane.setAttribute('role', 'tabpanel');
        pane.setAttribute('aria-labelledby', `tab-${charId}`);
        
        pane.innerHTML = `
            <!-- Progress Summary -->
            <div class="card mb-3">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-md-6">
                            <div class="d-flex gap-4">
                                <div class="progress-stat">
                                    <span class="text-muted small">Total Items:</span>
                                    <strong id="total-items-${charId}" class="ms-1">0</strong>
                                </div>
                                <div class="progress-stat">
                                    <span class="text-muted small">Collected:</span>
                                    <strong id="collected-items-${charId}" class="ms-1 text-success">0</strong>
                                </div>
                                <div class="progress-stat">
                                    <span class="text-muted small">Progress:</span>
                                    <strong id="progress-percentage-${charId}" class="ms-1">0%</strong>
                                </div>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="progress" style="height: 20px;">
                                <div id="progress-fill-${charId}" class="progress-bar bg-success" role="progressbar" style="width: 0%"></div>
                            </div>
                        </div>
                        <div class="col-md-3 text-end">
                            <div class="d-flex gap-2 justify-content-end">
                                <button type="button" class="btn btn-outline-primary btn-sm" onclick="tracker.openBulkImportModal('${charId}')">
                                    <i class="fas fa-file-import"></i> Bulk Import CSV
                                </button>
                                <button type="button" class="btn btn-outline-danger btn-sm" onclick="tracker.clearTab('${charId}')">
                                    <i class="fas fa-trash-alt"></i> Clear Tab
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Column Tags Manager -->
            <div id="columnTagsManager-${charId}" class="card mb-3">
                <div class="card-header">
                    <h5 class="card-title mb-0">
                        <i class="fas fa-tags text-info"></i> Column Tags Manager
                    </h5>
                </div>
                <div class="card-body">
                    <ul class="nav nav-tabs mb-3" id="columnTagsTabs-${charId}" role="tablist">
                        <li class="nav-item" role="presentation">
                            <button class="nav-link active" id="collection-tab-${charId}" data-bs-toggle="tab" data-bs-target="#collection-tags-${charId}" type="button" role="tab">
                                Collection (Phase)
                            </button>
                        </li>
                        <li class="nav-item" role="presentation">
                            <button class="nav-link" id="droptype-tab-${charId}" data-bs-toggle="tab" data-bs-target="#droptype-tags-${charId}" type="button" role="tab">
                                Drop Type
                            </button>
                        </li>
                        <li class="nav-item" role="presentation">
                            <button class="nav-link" id="location-tab-${charId}" data-bs-toggle="tab" data-bs-target="#location-tags-${charId}" type="button" role="tab">
                                Location
                            </button>
                        </li>
                    </ul>
                    
                    <div class="tab-content" id="columnTagsContent-${charId}">
                        <div class="tab-pane fade show active" id="collection-tags-${charId}" role="tabpanel">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <p class="text-muted mb-0">Manage Collection (Phase) tags</p>
                                <div class="btn-group btn-group-sm">
                                    <button class="btn btn-outline-primary" onclick="tracker.addNewTag('${charId}', 'collection')">
                                        <i class="fas fa-plus"></i> Add Tag
                                    </button>
                                </div>
                            </div>
                            <div class="mb-3">
                                <div class="input-group input-group-sm">
                                    <input type="text" class="form-control" id="collectionSearch-${charId}" placeholder="Search collection tags..." onkeyup="tracker.filterTags('${charId}', 'collection', this.value)">
                                    <button class="btn btn-outline-secondary" type="button" onclick="tracker.clearCurrentFilter()" title="Clear filter">
                                        <i class="fas fa-times"></i>
                                    </button>
                                </div>
                            </div>
                            <div id="collectionTagList-${charId}" class="d-flex flex-wrap gap-2">
                                <!-- Collection tags will be populated here -->
                            </div>
                        </div>
                        
                        <div class="tab-pane fade" id="droptype-tags-${charId}" role="tabpanel">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <p class="text-muted mb-0">Manage Drop Type tags</p>
                                <div class="btn-group btn-group-sm">
                                    <button class="btn btn-outline-primary" onclick="tracker.addNewTag('${charId}', 'dropType')">
                                        <i class="fas fa-plus"></i> Add Tag
                                    </button>
                                </div>
                            </div>
                            <div class="mb-3">
                                <div class="input-group input-group-sm">
                                    <input type="text" class="form-control" id="dropTypeSearch-${charId}" placeholder="Search drop type tags..." onkeyup="tracker.filterTags('${charId}', 'dropType', this.value)">
                                    <button class="btn btn-outline-secondary" type="button" onclick="tracker.clearCurrentFilter()" title="Clear filter">
                                        <i class="fas fa-times"></i>
                                    </button>
                                </div>
                            </div>
                            <div id="dropTypeTagList-${charId}" class="d-flex flex-wrap gap-2">
                                <!-- Drop Type tags will be populated here -->
                            </div>
                        </div>
                        
                        <div class="tab-pane fade" id="location-tags-${charId}" role="tabpanel">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <p class="text-muted mb-0">Manage Location tags</p>
                                <div class="btn-group btn-group-sm">
                                    <button class="btn btn-outline-primary" onclick="tracker.addNewTag('${charId}', 'location')">
                                        <i class="fas fa-plus"></i> Add Tag
                                    </button>
                                </div>
                            </div>
                            <div class="mb-3">
                                <div class="input-group input-group-sm">
                                    <input type="text" class="form-control" id="locationSearch-${charId}" placeholder="Search location tags..." onkeyup="tracker.filterTags('${charId}', 'location', this.value)">
                                    <button class="btn btn-outline-secondary" type="button" onclick="tracker.clearCurrentFilter()" title="Clear filter">
                                        <i class="fas fa-times"></i>
                                    </button>
                                </div>
                            </div>
                            <div id="locationTagList-${charId}" class="d-flex flex-wrap gap-2">
                                <!-- Location tags will be populated here -->
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="main-content-area">
                <!-- Filters -->
                <div class="card mb-3 filters-section">
                    <div class="card-body">
                        <div class="row g-3 align-items-center">
                            <div class="col-md-3">
                                <input type="text" id="search-filter-${charId}" class="form-control" placeholder="🔍 Search items...">
                            </div>
                        <div class="col-md-2">
                            <select id="slot-filter-${charId}" class="form-select">
                                <option value="">All Slots</option>
                            </select>
                        </div>
                        <div class="col-md-2">
                            <select id="quality-filter-${charId}" class="form-select">
                                <option value="">All Qualities</option>
                                <option value="Poor">Poor</option>
                                <option value="Common">Common</option>
                                <option value="Uncommon">Uncommon</option>
                                <option value="Rare">Rare</option>
                                <option value="Epic">Epic</option>
                                <option value="Legendary">Legendary</option>
                                <option value="Artifact">Artifact</option>
                                <option value="Heirloom">Heirloom</option>
                                <option value="N/A">N/A</option>
                            </select>
                        </div>
                        <div class="col-md-2">
                            <select id="collection-filter-${charId}" class="form-select">
                                <option value="">All Collections</option>
                            </select>
                        </div>
                        <div class="col-md-3">
                            <div class="d-flex gap-3">
                                <div class="form-check">
                                    <input class="form-check-input" type="checkbox" id="show-collected-${charId}">
                                    <label class="form-check-label" for="show-collected-${charId}">Only Collected</label>
                                </div>
                                <div class="form-check">
                                    <input class="form-check-input" type="checkbox" id="show-uncollected-${charId}">
                                    <label class="form-check-label" for="show-uncollected-${charId}">Only Missing</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Collection Table -->
            <div class="card table-container">
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table id="collection-table-${charId}" class="table table-hover mb-0">
                            <thead class="table-light sticky-top">
                                <tr>
                                    <th width="40" class="text-center"><i class="fas fa-check"></i></th>
                                    <th class="sortable" data-sort="slot" style="cursor: pointer;">Slot <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="name" style="cursor: pointer;">Name <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="quality" style="cursor: pointer;">Quality <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="dropType" style="cursor: pointer;">Drop Type <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="location" style="cursor: pointer;">Location <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="details" style="cursor: pointer;">Details <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="collection" style="cursor: pointer;">Phase/Collection <i class="sort-icon"></i></th>
                                    <th class="sortable" data-sort="notes" style="cursor: pointer;">Notes <i class="sort-icon"></i></th>
                                    <th width="60"></th>
                                </tr>
                            </thead>
                            <tbody id="collection-tbody-${charId}">
                                <!-- Items will be populated here -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Add Item Button -->
            <div class="add-item-section text-center">
                <button id="addItemBtn-${charId}" class="btn btn-outline-secondary"><i class="fas fa-plus"></i> Add Item</button>
            </div>
            </div> <!-- End main-content-area -->
        `;
        
        return pane;
    }

    // Table Rendering
    renderTable(charId) {
        const tbody = document.getElementById(`collection-tbody-${charId}`);
        if (!tbody) return;
        
        const character = this.characters[charId];
        if (!character) return;
        
        let items = [...this.csvData, ...character.customItems];
        
        // Filter out hidden items
        if (character.hiddenItems && character.hiddenItems.length > 0) {
            items = items.filter(item => {
                const itemKey = this.getItemKey(item);
                return !character.hiddenItems.includes(itemKey);
            });
        }
        
        // Apply filters
        items = this.applyFilters(items, charId);
        
        // Apply sorting
        if (this.sortColumn) {
            items.sort((a, b) => {
                let aVal = a[this.sortColumn] || '';
                let bVal = b[this.sortColumn] || '';
                
                if (typeof aVal === 'string') aVal = aVal.toLowerCase();
                if (typeof bVal === 'string') bVal = bVal.toLowerCase();
                
                if (aVal < bVal) return this.sortDirection === 'asc' ? -1 : 1;
                if (aVal > bVal) return this.sortDirection === 'asc' ? 1 : -1;
                return 0;
            });
        }
        
        tbody.innerHTML = '';
        
        if (items.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center py-4 text-muted">
                        <div class="empty-state">
                            <h3>No items found</h3>
                            <p>Try adjusting your filters or add some items.</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }
        
        items.forEach((item, index) => {
            const itemKey = this.getItemKey(item);
            const isCollected = character.collected[itemKey] || false;
            
            const row = document.createElement('tr');
            row.className = isCollected ? 'row-collected' : '';
            
            row.innerHTML = `
                <td class="text-center">
                    <input type="checkbox" class="form-check-input collection-checkbox" 
                           ${isCollected ? 'checked' : ''} 
                           onchange="tracker.toggleCollection('${charId}', '${itemKey}', this.checked)">
                </td>
                <td contenteditable="true" data-field="slot" data-char="${charId}" data-index="${index}">${this.escapeHtml(item.slot)}</td>
                <td contenteditable="true" data-field="name" data-char="${charId}" data-index="${index}" class="quality-${this.getQualityClass(item.quality)}">${this.escapeHtml(item.name)}</td>
                <td data-field="quality" data-char="${charId}" data-index="${index}" class="quality-${this.getQualityClass(item.quality)}">
                    <select class="form-select form-select-sm" onchange="tracker.updateItemField('${charId}', ${index}, 'quality', this.value)">
                        <option value="Poor" ${item.quality === 'Poor' ? 'selected' : ''}>Poor</option>
                        <option value="Common" ${item.quality === 'Common' ? 'selected' : ''}>Common</option>
                        <option value="Uncommon" ${item.quality === 'Uncommon' ? 'selected' : ''}>Uncommon</option>
                        <option value="Rare" ${item.quality === 'Rare' ? 'selected' : ''}>Rare</option>
                        <option value="Epic" ${item.quality === 'Epic' ? 'selected' : ''}>Epic</option>
                        <option value="Legendary" ${item.quality === 'Legendary' ? 'selected' : ''}>Legendary</option>
                        <option value="Artifact" ${item.quality === 'Artifact' ? 'selected' : ''}>Artifact</option>
                        <option value="Heirloom" ${item.quality === 'Heirloom' ? 'selected' : ''}>Heirloom</option>
                        <option value="N/A" ${item.quality === 'N/A' ? 'selected' : ''}>N/A</option>
                    </select>
                </td>
                <td class="collection-cell" data-field="dropType" data-char="${charId}" data-index="${index}" data-raw-value="${this.escapeHtml(item.dropType)}">${this.formatSingleTag(item.dropType, 'dropType')}</td>
                <td class="collection-cell" data-field="location" data-char="${charId}" data-index="${index}" data-raw-value="${this.escapeHtml(item.location)}">${this.formatSingleTag(item.location, 'location')}</td>
                <td contenteditable="true" data-field="details" data-char="${charId}" data-index="${index}">${this.escapeHtml(item.details)}</td>
                <td class="collection-cell" data-field="collection" data-char="${charId}" data-index="${index}" data-raw-value="${this.escapeHtml(item.collection)}">${this.formatCollection(item.collection)}</td>
                <td contenteditable="true" data-field="notes" data-char="${charId}" data-index="${index}">${this.escapeHtml(item.notes)}</td>
                <td>
                    <button class="btn btn-outline-danger btn-sm" onclick="tracker.removeItem('${charId}', ${index}, ${item.isCustom || false})" title="Remove item">
                        <i class="fas fa-times"></i>
                    </button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
        // Add event listeners for inline editing
        this.setupInlineEditing(charId);
    }

    applyFilters(items, charId) {
        const searchFilter = document.getElementById(`search-filter-${charId}`)?.value.toLowerCase() || '';
        const slotFilter = document.getElementById(`slot-filter-${charId}`)?.value || '';
        const qualityFilter = document.getElementById(`quality-filter-${charId}`)?.value || '';
        const collectionFilter = document.getElementById(`collection-filter-${charId}`)?.value || '';
        const showCollected = document.getElementById(`show-collected-${charId}`)?.checked || false;
        const showUncollected = document.getElementById(`show-uncollected-${charId}`)?.checked || false;
        
        const character = this.characters[charId];
        
        return items.filter(item => {
            const itemKey = this.getItemKey(item);
            const isCollected = character.collected[itemKey] || false;
            
            // Search filter
            if (searchFilter) {
                const searchText = `${item.name} ${item.location} ${item.details} ${item.collection}`.toLowerCase();
                if (!searchText.includes(searchFilter)) return false;
            }
            
            // Slot filter
            if (slotFilter && item.slot !== slotFilter) return false;
            
            // Quality filter
            if (qualityFilter && item.quality !== qualityFilter) return false;
            
            // Collection filter
            if (collectionFilter && !item.collection.includes(collectionFilter)) return false;
            
            // Collection status filters
            if (showCollected && !isCollected) return false;
            if (showUncollected && isCollected) return false;
            
            return true;
        });
    }

    populateFilters() {
        Object.keys(this.characters).forEach(charId => {
            this.populateFilterOptions(charId);
        });
    }

    populateFilterOptions(charId) {
        const slotFilter = document.getElementById(`slot-filter-${charId}`);
        const collectionFilter = document.getElementById(`collection-filter-${charId}`);
        
        if (!slotFilter || !collectionFilter) return;
        
        const character = this.characters[charId];
        const items = [...this.csvData, ...character.customItems];
        
        // Populate slot filter
        const slots = [...new Set(items.map(item => item.slot))].sort();
        slotFilter.innerHTML = '<option value="">All Slots</option>';
        slots.forEach(slot => {
            if (slot) {
                slotFilter.innerHTML += `<option value="${slot}">${slot}</option>`;
            }
        });
        
        // Populate collection filter
        const collections = [...new Set(items.flatMap(item => 
            item.collection.split('/').map(c => c.trim())
        ))].sort();
        collectionFilter.innerHTML = '<option value="">All Collections</option>';
        collections.forEach(collection => {
            if (collection) {
                collectionFilter.innerHTML += `<option value="${collection}">${collection}</option>`;
            }
        });
    }

    // Item Management
    toggleCollection(charId, itemKey, isCollected) {
        if (!this.characters[charId]) return;
        
        if (isCollected) {
            this.characters[charId].collected[itemKey] = true;
        } else {
            delete this.characters[charId].collected[itemKey];
        }
        
        this.saveData();
        this.updateProgress(charId);
        
        // Update row styling
        const checkbox = event.target;
        const row = checkbox.closest('tr');
        if (isCollected) {
            row.className = 'row-collected';
        } else {
            row.className = '';
        }
    }

    addItem() {
        // Add empty item to custom items
        const newItem = {
            slot: '',
            name: '',
            quality: 'Common',
            dropType: '',
            location: '',
            details: '',
            collection: '',
            notes: '',
            isCustom: true,
            isEditing: true
        };
        
        this.characters[this.currentCharacter].customItems.push(newItem);
        this.saveData();
        this.renderTable(this.currentCharacter);
        this.updateProgress(this.currentCharacter);
        this.populateFilterOptions(this.currentCharacter);
        
        // Focus on the first editable cell of the new row
        setTimeout(() => {
            const tbody = document.getElementById(`collection-tbody-${this.currentCharacter}`);
            const lastRow = tbody.lastElementChild;
            if (lastRow) {
                const firstEditableCell = lastRow.querySelector('[contenteditable="true"]');
                if (firstEditableCell) {
                    firstEditableCell.focus();
                }
            }
        }, 100);
    }

    removeItem(charId, index, isCustom) {
        const character = this.characters[charId];
        if (!character) return;
        
        let items = [...this.csvData, ...character.customItems];
        const item = items[index];
        
        if (!item) return;
        
        const itemName = item.name || 'this item';
        if (confirm(`Are you sure you want to remove "${itemName}"?`)) {
            if (isCustom) {
                // Remove from custom items
                const customIndex = index - this.csvData.length;
                if (customIndex >= 0 && customIndex < character.customItems.length) {
                    character.customItems.splice(customIndex, 1);
                }
            } else {
                // For CSV items, add to hidden items list
                if (!character.hiddenItems) {
                    character.hiddenItems = [];
                }
                const itemKey = this.getItemKey(item);
                if (!character.hiddenItems.includes(itemKey)) {
                    character.hiddenItems.push(itemKey);
                }
                // Also remove from collected if it was collected
                if (character.collected[itemKey]) {
                    delete character.collected[itemKey];
                }
            }
            
            this.saveData();
            this.renderTable(charId);
            this.updateProgress(charId);
            this.populateFilterOptions(charId);
        }
    }

    setupInlineEditing(charId) {
        const tbody = document.getElementById(`collection-tbody-${charId}`);
        if (!tbody) return;
        
        // Add event listeners for contenteditable cells
        tbody.querySelectorAll('[contenteditable="true"]').forEach(cell => {
            // Save on Enter key
            cell.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    cell.blur();
                }
            });
            
            // Save on blur (clicking out)
            cell.addEventListener('blur', () => {
                const charId = cell.dataset.char;
                const index = parseInt(cell.dataset.index);
                const field = cell.dataset.field;
                const value = cell.textContent.trim();
                
                this.updateItemField(charId, index, field, value);
            });
            
            // Prevent line breaks in contenteditable
            cell.addEventListener('paste', (e) => {
                e.preventDefault();
                const text = (e.clipboardData || window.clipboardData).getData('text/plain');
                document.execCommand('insertText', false, text.replace(/\n/g, ' '));
            });
        });
        
        // Add special handling for collection cells
        tbody.querySelectorAll('.collection-cell').forEach(cell => {
            // On click, convert to editable raw text
            cell.addEventListener('click', () => {
                if (cell.contentEditable === 'true') return; // Already editing
                
                const rawValue = cell.dataset.rawValue;
                cell.contentEditable = 'true';
                cell.textContent = rawValue;
                cell.focus();
                
                // Select all text
                const range = document.createRange();
                range.selectNodeContents(cell);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
            });
            
            // On blur, save and convert back to pills
            cell.addEventListener('blur', () => {
                const charId = cell.dataset.char;
                const index = parseInt(cell.dataset.index);
                const field = cell.dataset.field;
                const value = cell.textContent.trim();
                
                // Update the data
                this.updateItemField(charId, index, field, value);
                
                // Update the raw value and display
                cell.dataset.rawValue = value;
                cell.contentEditable = 'false';
                cell.innerHTML = this.formatCollection(value);
            });
            
            // Handle Enter key
            cell.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    cell.blur();
                }
            });
        });
    }

    updateItemField(charId, index, field, value) {
        const character = this.characters[charId];
        if (!character) return;
        
        // Handle "Add New Tag" option
        if (value === '__ADD_NEW__') {
            const newTag = prompt(`Enter new ${field} tag name:`);
            if (!newTag || !newTag.trim()) return;
            
            const trimmed = newTag.trim();
            if (this.columnTags[field] && this.columnTags[field].has(trimmed)) {
                alert('Tag already exists!');
                return;
            }
            
            // Create new tag
            if (!this.columnTags[field]) this.columnTags[field] = new Map();
            this.columnTags[field].set(trimmed, this.generateWCAGColor());
            this.saveColumnTags();
            this.applyAllTagStyles();
            this.populateAllColumnTags();
            
            // Set the new value
            value = trimmed;
        }
        
        // Find the item (accounting for CSV items + custom items)
        let items = [...this.csvData, ...character.customItems];
        const customIndex = index - this.csvData.length;
        
        if (customIndex >= 0 && customIndex < character.customItems.length) {
            // Update custom item
            character.customItems[customIndex][field] = value;
            
            // Update quality class if quality changed
            if (field === 'quality') {
                const row = document.querySelector(`[data-char="${charId}"][data-index="${index}"]`).closest('tr');
                const nameCell = row.querySelector('[data-field="name"]');
                const qualityCell = row.querySelector('[data-field="quality"]');
                
                // Remove old quality classes
                ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom', 'n-a'].forEach(q => {
                    nameCell.classList.remove(`quality-${q}`);
                    qualityCell.classList.remove(`quality-${q}`);
                });
                
                // Add new quality class
                const qualityClass = this.getQualityClass(value);
                nameCell.classList.add(`quality-${qualityClass}`);
                qualityCell.classList.add(`quality-${qualityClass}`);
            }
            
            this.saveData();
            this.updateProgress(charId);
            this.populateFilterOptions(charId);
            
            // Auto-create tags for tagged columns
            this.autoCreateTagIfNeeded(field, value);
        }
        
    }

    autoCreateTagIfNeeded(field, value) {
        if (!value || !value.trim()) return;
        
        const taggedColumns = ['collection', 'dropType', 'location'];
        if (!taggedColumns.includes(field)) return;
        
        if (!this.columnTags[field]) this.columnTags[field] = new Map();
        
        if (field === 'collection') {
            // Handle multiple tags separated by "/"
            value.split('/').forEach(tag => {
                const trimmed = tag.trim();
                if (trimmed && !this.columnTags[field].has(trimmed)) {
                    this.columnTags[field].set(trimmed, this.generateWCAGColor());
                }
            });
        } else {
            // Handle single tag
            const trimmed = value.trim();
            if (!this.columnTags[field].has(trimmed)) {
                this.columnTags[field].set(trimmed, this.generateWCAGColor());
            }
        }
        
        this.saveColumnTags();
        this.applyAllTagStyles();
        this.populateAllColumnTags();
    }

    openBulkImportModal(charId = null) {
        // Store the target character for import
        this.importTargetCharId = charId || this.currentCharacter;
        
        // Clear previous file selection
        document.getElementById('csvFile').value = '';
        
        // Reset to append mode
        document.getElementById('importAppend').checked = true;
        document.getElementById('importReplace').checked = false;
        document.getElementById('replaceWarning').classList.add('d-none');
        
        // Setup warning toggle
        this.setupImportModeToggle();
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('bulkImportModal'));
        modal.show();
    }

    downloadSampleCSV() {
        // Create sample CSV data with proper headers and example rows
        const sampleData = [
            // Header row
            ['Slot', 'Name', 'Quality', 'Drop Type', 'Location', 'Details', 'Phase/Collection', 'Notes'],
            
            // Example rows showing different item types
            ['Helm', 'Frostfire Circlet', 'Epic', 'Raid Boss', 'Naxxramas', 'Kel\'Thuzad', 'T3', ''],
            ['Chest', 'Robe of the Archmage', 'Epic', 'Crafted', 'Tailoring', 'Tailoring', 'Phase 4/5', ''],
            ['Legs', 'Bloodvine Leggings', 'Epic', 'Crafted', 'Tailoring', 'Zul\'Gurub Pattern', 'Phase 4/5/6', '3-set bonus'],
            ['Trinket', 'Briarwood Reed', 'Epic', 'Dungeon Boss', 'Upper Blackrock Spire', 'Jed Runewatcher', 'Phase 1/2/3/4/5/6', ''],
            ['Mount', 'Swift Frostsaber', 'Epic', 'Vendor', 'Darnassus', 'Lelanai', 'Mounts', ''],
            ['Faction', 'Argent Dawn', 'N/A', 'Reputation', 'Eastern Plaguelands', 'Dungeon/Raid Faction', 'Factions Reachable to Exalted', ''],
            ['Title', 'Jenkins', 'N/A', 'Achievement', 'UBRS', 'Leeeeeeeeeeeeroy!', 'Titles', ''],
            ['Pet', 'Tiny Crimson Whelpling', 'Rare', 'World Drop', 'Wetlands', 'Dragonkin', 'World Drop Pets', '']
        ];
        
        // Convert to CSV format
        const csvContent = sampleData.map(row => 
            row.map(cell => {
                // Handle cells with commas, quotes, or newlines by wrapping in quotes
                if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
                    return '"' + cell.replace(/"/g, '""') + '"';
                }
                return cell;
            }).join(',')
        ).join('\n');
        
        // Create and trigger download
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', 'wow-collection-tracker-sample.csv');
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }

    setupImportModeToggle() {
        const appendRadio = document.getElementById('importAppend');
        const replaceRadio = document.getElementById('importReplace');
        const warningDiv = document.getElementById('replaceWarning');
        
        const toggleWarning = () => {
            if (replaceRadio.checked) {
                warningDiv.classList.remove('d-none');
            } else {
                warningDiv.classList.add('d-none');
            }
        };
        
        // Remove existing listeners to prevent duplicates
        appendRadio.removeEventListener('change', toggleWarning);
        replaceRadio.removeEventListener('change', toggleWarning);
        
        // Add new listeners
        appendRadio.addEventListener('change', toggleWarning);
        replaceRadio.addEventListener('change', toggleWarning);
    }

    importCSV() {
        // Show loading state
        this.setImportLoadingState(true);
        
        const fileInput = document.getElementById('csvFile');
        const file = fileInput.files[0];
        
        if (!file) {
            alert('Please select a CSV file to import.');
            this.setImportLoadingState(false);
            return;
        }

        // Check file type
        if (!file.name.toLowerCase().endsWith('.csv') && !file.name.toLowerCase().endsWith('.txt')) {
            alert('Please select a CSV or TXT file.');
            this.setImportLoadingState(false);
            return;
        }

        // Check import mode
        const isReplace = document.getElementById('importReplace').checked;
        
        // Use the stored target character
        const targetCharId = this.importTargetCharId || this.currentCharacter;
        
        // Confirm destructive action
        if (isReplace) {
            const character = this.characters[targetCharId];
            const customItemCount = character.customItems.length;
            
            if (customItemCount > 0) {
                const confirmMessage = `⚠️ DESTRUCTIVE ACTION ⚠️\n\nThis will permanently delete all ${customItemCount} custom items for this character and replace them with the CSV data.\n\nThis action cannot be undone!\n\nAre you sure you want to continue?`;
                
                if (!confirm(confirmMessage)) {
                    return;
                }
            }
        }

        // Read the file
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const csvData = e.target.result;
                const items = this.parseCSV(csvData);
                
                if (items.length === 0) {
                    alert('No valid items found in CSV file.');
                    return;
                }

                // Handle replace or append
                const character = this.characters[targetCharId];
                
                if (isReplace) {
                    // Clear all custom items and replace
                    character.customItems = [];
                    // Also clear any collection status for custom items
                    const keysToRemove = Object.keys(character.collected).filter(key => 
                        key.startsWith('custom_') || !this.csvData.some(csvItem => 
                            this.getItemKey(csvItem) === key
                        )
                    );
                    keysToRemove.forEach(key => delete character.collected[key]);
                }
                
                // Add new items
                items.forEach(item => {
                    character.customItems.push({
                        ...item,
                        isCustom: true
                    });
                    
                    // Auto-create tags from imported items
                    this.autoCreateTagIfNeeded('collection', item.collection);
                    this.autoCreateTagIfNeeded('dropType', item.dropType);
                    this.autoCreateTagIfNeeded('location', item.location);
                });

                // Update UI
                this.saveData();
                this.renderTable(targetCharId);
                this.updateProgress(targetCharId);
                this.populateFilterOptions(targetCharId);

                // Close modal
                const modal = bootstrap.Modal.getInstance(document.getElementById('bulkImportModal'));
                modal.hide();

                const actionText = isReplace ? 'replaced with' : 'imported';
                alert(`Successfully ${actionText} ${items.length} items from ${file.name}!`);
                
                // Hide loading state
                this.setImportLoadingState(false);

            } catch (error) {
                alert(`Error importing CSV: ${error.message}`);
                // Hide loading state on error
                this.setImportLoadingState(false);
            }
        };

        reader.onerror = () => {
            alert('Error reading file. Please try again.');
            // Hide loading state on file read error
            this.setImportLoadingState(false);
        };

        reader.readAsText(file);
    }

    setImportLoadingState(isLoading) {
        const importBtn = document.getElementById('importBtn');
        const importBtnText = document.getElementById('importBtnText');
        const importSpinner = document.getElementById('importSpinner');
        
        if (isLoading) {
            // Show loading state
            importBtn.disabled = true;
            importBtnText.textContent = 'Importing...';
            importSpinner.classList.remove('d-none');
        } else {
            // Hide loading state
            importBtn.disabled = false;
            importBtnText.textContent = 'Import Items';
            importSpinner.classList.add('d-none');
        }
    }

    parseCSV(csvData) {
        const lines = csvData.split('\n').map(line => line.trim()).filter(line => line);
        if (lines.length === 0) {
            throw new Error('No data found');
        }

        const items = [];
        let hasHeader = false;

        // Check if first line looks like a header
        const firstLine = lines[0].toLowerCase();
        if (firstLine.includes('slot') && firstLine.includes('name') && firstLine.includes('quality')) {
            hasHeader = true;
        }

        const dataLines = hasHeader ? lines.slice(1) : lines;

        dataLines.forEach((line, index) => {
            if (!line) return;

            // Parse CSV line (handle quoted values)
            const values = this.parseCSVLine(line);
            
            if (values.length < 3) {
                console.warn(`Skipping line ${index + 1}: insufficient columns`);
                return;
            }

            const item = {
                slot: (values[0] || '').trim(),
                name: (values[1] || '').trim(),
                quality: (values[2] || 'Common').trim(),
                dropType: (values[3] || '').trim(),
                location: (values[4] || '').trim(),
                details: (values[5] || '').trim(),
                collection: (values[6] || '').trim(),
                notes: (values[7] || '').trim()
            };

            // Validate required fields
            if (!item.slot || !item.name) {
                console.warn(`Skipping line ${index + 1}: missing slot or name`);
                return;
            }

            // Validate quality
            const validQualities = ['Poor', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Artifact', 'Heirloom', 'N/A'];
            if (!validQualities.includes(item.quality)) {
                item.quality = 'Common';
            }

            items.push(item);
        });

        return items;
    }

    parseCSVLine(line) {
        const values = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                values.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        
        values.push(current);
        return values;
    }

    clearItemForm() {
        ['itemSlot', 'itemName', 'itemQuality', 'itemDropType', 'itemLocation', 'itemDetails', 'itemCollection', 'itemNotes']
            .forEach(id => {
                const element = document.getElementById(id);
                if (element) element.value = '';
            });
    }

    // Progress Tracking
    updateProgress(charId) {
        const character = this.characters[charId];
        if (!character) return;
        
        // Calculate total items excluding hidden ones
        let allItems = [...this.csvData, ...character.customItems];
        if (character.hiddenItems && character.hiddenItems.length > 0) {
            allItems = allItems.filter(item => {
                const itemKey = this.getItemKey(item);
                return !character.hiddenItems.includes(itemKey);
            });
        }
        
        const totalItems = allItems.length;
        const collectedItems = Object.keys(character.collected).length;
        const percentage = totalItems > 0 ? Math.round((collectedItems / totalItems) * 100) : 0;
        
        const totalElement = document.getElementById(`total-items-${charId}`);
        const collectedElement = document.getElementById(`collected-items-${charId}`);
        const percentageElement = document.getElementById(`progress-percentage-${charId}`);
        const progressFill = document.getElementById(`progress-fill-${charId}`);
        
        if (totalElement) totalElement.textContent = totalItems;
        if (collectedElement) collectedElement.textContent = collectedItems;
        if (percentageElement) percentageElement.textContent = `${percentage}%`;
        if (progressFill) progressFill.style.width = `${percentage}%`;
    }

    // Utility Functions
    getItemKey(item) {
        return `${item.slot}-${item.name}`.toLowerCase().replace(/[^a-z0-9-]/g, '');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getQualityClass(quality) {
        if (quality === 'N/A') {
            return 'n-a';
        }
        return quality.toLowerCase();
    }

    formatCollection(collection) {
        console.log('formatCollection called with:', collection);
        if (!collection) return '';
        
        return collection.split('/').map(phase => {
            const trimmed = phase.trim();
            const className = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
            console.log(`Creating pill for: ${trimmed}, className: ${className}`);
            return `<button type="button" class="btn btn-sm phase-pill phase-${className}" onclick="tracker.filterByTag('${trimmed}', 'collection')">${trimmed}</button>`;
        }).join(' ');
    }

    formatSingleTag(value, column) {
        console.log(`formatSingleTag called with: ${value} for column: ${column}`);
        if (!value || !value.trim()) return '';
        
        const trimmed = value.trim();
        const className = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
        console.log(`Creating single tag pill for: ${trimmed}, className: ${className}`);
        return `<button type="button" class="btn btn-sm phase-pill phase-${className}" onclick="tracker.filterByTag('${trimmed}', '${column}')">${trimmed}</button>`;
    }

    // Universal Column Tags Manager
    initializeColumnTags() {
        console.log('Initializing column tags system...');
        
        // Initialize column tags data structure
        if (!this.columnTags) {
            this.columnTags = {
                collection: new Map(),
                dropType: new Map(),
                location: new Map()
            };
        }
        
        // Load existing column tags from localStorage
        this.loadColumnTags();
        
        // Auto-discover and create tags from existing data
        this.autoDiscoverTags();
    }

    loadColumnTags() {
        const saved = localStorage.getItem('columnTags');
        if (saved) {
            const data = JSON.parse(saved);
            Object.entries(data).forEach(([column, tags]) => {
                this.columnTags[column] = new Map(Object.entries(tags));
            });
        }
    }

    saveColumnTags() {
        const data = {};
        Object.entries(this.columnTags).forEach(([column, tagMap]) => {
            data[column] = Object.fromEntries(tagMap);
        });
        localStorage.setItem('columnTags', JSON.stringify(data));
    }

    autoDiscoverTags() {
        console.log('Auto-discovering tags from existing data...');
        
        // Get all items
        const allItems = [...this.csvData];
        Object.values(this.characters).forEach(char => {
            allItems.push(...char.customItems);
        });

        // Discover collection tags
        allItems.forEach(item => {
            if (item.collection) {
                item.collection.split('/').forEach(tag => {
                    const trimmed = tag.trim();
                    if (trimmed && !this.columnTags.collection.has(trimmed)) {
                        this.columnTags.collection.set(trimmed, this.generateWCAGColor());
                    }
                });
            }
            
            // Discover dropType tags
            if (item.dropType) {
                const trimmed = item.dropType.trim();
                if (trimmed && !this.columnTags.dropType.has(trimmed)) {
                    this.columnTags.dropType.set(trimmed, this.generateWCAGColor());
                }
            }
            
            // Discover location tags
            if (item.location) {
                const trimmed = item.location.trim();
                if (trimmed && !this.columnTags.location.has(trimmed)) {
                    this.columnTags.location.set(trimmed, this.generateWCAGColor());
                }
            }
        });
        
        this.saveColumnTags();
        this.applyAllTagStyles();
    }

    generateWCAGColor() {
        // Generate WCAG Level A compliant random colors
        const colors = [
            { backgroundColor: '#dc3545', textColor: '#ffffff' }, // Red
            { backgroundColor: '#fd7e14', textColor: '#ffffff' }, // Orange
            { backgroundColor: '#ffc107', textColor: '#000000' }, // Yellow
            { backgroundColor: '#20c997', textColor: '#ffffff' }, // Teal
            { backgroundColor: '#0dcaf0', textColor: '#000000' }, // Light Blue
            { backgroundColor: '#6f42c1', textColor: '#ffffff' }, // Purple
            { backgroundColor: '#198754', textColor: '#ffffff' }, // Green
            { backgroundColor: '#0d6efd', textColor: '#ffffff' }, // Blue
            { backgroundColor: '#e83e8c', textColor: '#ffffff' }, // Pink
            { backgroundColor: '#795548', textColor: '#ffffff' }, // Brown
            { backgroundColor: '#6c757d', textColor: '#ffffff' }, // Gray
            { backgroundColor: '#ff5722', textColor: '#ffffff' }, // Deep Orange
            { backgroundColor: '#9c27b0', textColor: '#ffffff' }, // Purple
            { backgroundColor: '#3f51b5', textColor: '#ffffff' }, // Indigo
            { backgroundColor: '#00bcd4', textColor: '#000000' }, // Cyan
            { backgroundColor: '#4caf50', textColor: '#ffffff' }, // Light Green
            { backgroundColor: '#ff9800', textColor: '#000000' }, // Orange
            { backgroundColor: '#607d8b', textColor: '#ffffff' }  // Blue Gray
        ];
        
        return colors[Math.floor(Math.random() * colors.length)];
    }

    populateAllColumnTags() {
        // Populate all three column tag lists for all characters
        Object.keys(this.characters).forEach(charId => {
            this.populateColumnTags(charId, 'collection');
            this.populateColumnTags(charId, 'dropType');
            this.populateColumnTags(charId, 'location');
        });
    }

    populateColumnTags(charId, column) {
        console.log(`Populating ${column} tags for ${charId}`);
        
        const tagList = document.getElementById(`${column}TagList-${charId}`);
        if (!tagList) {
            console.error(`${column}TagList-${charId} element not found!`);
            return;
        }

        // Clear and populate tag list
        tagList.innerHTML = '';
        
        const tags = this.columnTags[column];
        [...tags.keys()].sort().forEach(tag => {
            const colors = tags.get(tag);
            const className = this.getTagClassName(tag);
            
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = `btn btn-sm phase-pill tag-${column}-${className} me-2 mb-2`;
            pill.textContent = tag;
            pill.style.backgroundColor = colors.backgroundColor;
            pill.style.borderColor = colors.backgroundColor;
            pill.style.color = colors.textColor;
            pill.onclick = () => this.filterByTag(tag, column);
            
            // Create wrapper for unified pill design
            const wrapper = document.createElement('div');
            wrapper.className = 'tag-pill-wrapper d-inline-flex align-items-center rounded-pill me-2 mb-2';
            wrapper.style.backgroundColor = colors.backgroundColor;
            wrapper.style.borderColor = colors.backgroundColor;
            
            // Update pill styling for left part of unified design
            pill.className = `btn btn-sm tag-pill-main`;
            pill.style.backgroundColor = 'transparent';
            pill.style.borderColor = 'transparent';
            pill.style.color = colors.textColor;
            pill.style.borderRadius = '0';
            pill.style.border = 'none';
            
            // Add edit button (hover only)
            const editBtn = document.createElement('span');
            editBtn.innerHTML = '<i class="far fa-edit"></i>';
            editBtn.className = 'tag-action-btn tag-edit-btn ms-1';
            editBtn.style.cursor = 'pointer';
            editBtn.style.color = colors.textColor;
            editBtn.onclick = (e) => {
                e.stopPropagation();
                this.editColumnTag(tag, column);
            };
            
            // Add delete button (hover only)
            const deleteBtn = document.createElement('span');
            deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
            deleteBtn.className = 'tag-action-btn tag-delete-btn ms-1';
            deleteBtn.style.cursor = 'pointer';
            deleteBtn.style.color = colors.textColor;
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                this.deleteColumnTag(tag, column);
            };
            
            wrapper.appendChild(pill);
            wrapper.appendChild(editBtn);
            wrapper.appendChild(deleteBtn);
            
            tagList.appendChild(wrapper);
        });
    }

    generateTagOptions(column, selectedValue) {
        console.log(`generateTagOptions called for ${column} with selectedValue:`, selectedValue);
        console.log(`columnTags[${column}]:`, this.columnTags?.[column]);
        
        if (!this.columnTags || !this.columnTags[column]) {
            console.log(`No columnTags for ${column}, falling back to plain value`);
            return `<option value="${this.escapeHtml(selectedValue || '')}" selected>${this.escapeHtml(selectedValue || '-- Select --')}</option>`;
        }

        let options = '<option value="">-- Select --</option>';
        
        const tags = [...this.columnTags[column].keys()].sort();
        console.log(`Tags for ${column}:`, tags);
        
        tags.forEach(tag => {
            const selected = tag === selectedValue ? 'selected' : '';
            options += `<option value="${this.escapeHtml(tag)}" ${selected}>${this.escapeHtml(tag)}</option>`;
        });
        
        // Add "Add New..." option
        options += '<option value="__ADD_NEW__">+ Add New Tag...</option>';
        
        console.log(`Generated options for ${column}:`, options);
        return options;
    }

    filterTags(charId, column, searchTerm) {
        const tagList = document.getElementById(`${column}TagList-${charId}`);
        if (!tagList) return;

        const searchLower = searchTerm.toLowerCase().trim();
        
        // If no search term, reset all tags to normal state and show all items
        if (!searchLower) {
            const allButtons = tagList.querySelectorAll('button');
            allButtons.forEach(button => {
                button.style.opacity = '';
                button.style.order = '';
            });
            this.filterTableByTags(charId, column, []);
            return;
        }

        const tagButtons = Array.from(tagList.querySelectorAll('button'));
        const matched = [];
        const unmatched = [];
        const matchedTagNames = [];

        // Separate matched and unmatched tags
        tagButtons.forEach(button => {
            const tagText = button.textContent.toLowerCase();
            if (tagText.includes(searchLower)) {
                matched.push(button);
                matchedTagNames.push(button.textContent.trim());
            } else {
                unmatched.push(button);
            }
        });

        // Sort matched tags alphabetically
        matched.sort((a, b) => a.textContent.localeCompare(b.textContent));
        
        // Sort unmatched tags alphabetically  
        unmatched.sort((a, b) => a.textContent.localeCompare(b.textContent));

        // Apply styling and ordering
        matched.forEach((button, index) => {
            button.style.opacity = '1';
            button.style.order = index;
        });

        unmatched.forEach((button, index) => {
            button.style.opacity = '0.25';
            button.style.order = matched.length + index;
        });

        // Filter table rows based on matched tags
        this.filterTableByTags(charId, column, matchedTagNames);
    }

    filterByTag(tag, column) {
        console.log(`Filtering by tag: ${tag} in column: ${column}`);
        
        // Get current character
        const charId = this.currentCharacter;
        
        // Check if this tag is already being filtered
        const isCurrentlyFiltered = this.currentFilter && 
            this.currentFilter.charId === charId && 
            this.currentFilter.column === column && 
            this.currentFilter.tag === tag;
        
        if (isCurrentlyFiltered) {
            // Toggle OFF - clear the filter
            console.log(`Toggling OFF filter for tag: ${tag}`);
            this.clearCurrentFilter();
        } else {
            // Toggle ON - apply the filter
            console.log(`Toggling ON filter for tag: ${tag}`);
            
            // Update search input
            const searchInput = document.getElementById(`${column}Search-${charId}`);
            if (searchInput) {
                searchInput.value = tag;
            }
            
            // Apply the filter
            this.filterTags(charId, column, tag);
            
            // Store current filter state
            this.currentFilter = { charId, column, tag };
            
            // Update visual state
            this.updateActiveTagVisuals();
        }
    }

    clearCurrentFilter() {
        if (!this.currentFilter) return;
        
        const { charId, column } = this.currentFilter;
        
        // Clear search input
        const searchInput = document.getElementById(`${column}Search-${charId}`);
        if (searchInput) {
            searchInput.value = '';
        }
        
        // Clear filters
        this.filterTags(charId, column, '');
        
        // Clear stored filter state
        this.currentFilter = null;
        
        // Update visual state
        this.updateActiveTagVisuals();
    }

    updateActiveTagVisuals() {
        // Remove active class from all tag wrappers
        document.querySelectorAll('.tag-pill-wrapper').forEach(wrapper => {
            wrapper.classList.remove('active');
        });
        
        // Remove active class from all table pills
        document.querySelectorAll('.phase-pill').forEach(pill => {
            pill.classList.remove('active');
        });
        
        if (!this.currentFilter) return;
        
        const { tag, column } = this.currentFilter;
        
        // Add active class to matching tag wrappers in manager
        document.querySelectorAll('.tag-pill-wrapper').forEach(wrapper => {
            const pillButton = wrapper.querySelector('.tag-pill-main');
            if (pillButton && pillButton.textContent.trim() === tag) {
                wrapper.classList.add('active');
            }
        });
        
        // Add active class to matching table pills
        document.querySelectorAll('.phase-pill').forEach(pill => {
            if (pill.textContent.trim() === tag) {
                pill.classList.add('active');
            }
        });
    }

    filterTableByTags(charId, column, matchedTagNames) {
        console.log(`Filtering table for charId: ${charId}, column: ${column}, tags:`, matchedTagNames);
        
        const tableBody = document.querySelector(`#collection-tbody-${charId}`);
        if (!tableBody) {
            console.error(`Table body not found for character: ${charId}`);
            return;
        }

        const rows = Array.from(tableBody.querySelectorAll('tr'));
        console.log(`Found ${rows.length} rows to filter`);

        // Show/hide sort icons (not the entire headers)
        const sortIcons = document.querySelectorAll('.sort-icon');
        const sortableHeaders = document.querySelectorAll('.sortable');
        
        // If no matched tags, restore normal state
        if (matchedTagNames.length === 0) {
            rows.forEach(row => {
                row.style.opacity = '';
            });
            // Show sort icons and restore clickability
            sortIcons.forEach(icon => icon.style.display = '');
            sortableHeaders.forEach(header => {
                header.style.cursor = 'pointer';
                header.style.pointerEvents = '';
            });
            return;
        }

        // Hide sort icons and disable clicking during filtering
        sortIcons.forEach(icon => icon.style.display = 'none');
        sortableHeaders.forEach(header => {
            header.style.cursor = 'default';
            header.style.pointerEvents = 'none';
        });

        // Separate and categorize rows
        const matchedRows = [];
        const unmatchedRows = [];

        rows.forEach((row, index) => {
            const columnCell = this.getColumnCellValue(row, column);
            const hasMatchedTag = this.rowContainsAnyTag(columnCell, matchedTagNames, column);
            const itemName = this.getItemName(row);
            
            console.log(`Row ${index}: name="${itemName}", columnCell="${columnCell}", hasMatch=${hasMatchedTag}`);
            
            if (hasMatchedTag) {
                matchedRows.push({ row, name: itemName });
            } else {
                unmatchedRows.push({ row, name: itemName });
            }
        });

        // Sort both groups alphabetically by name
        matchedRows.sort((a, b) => a.name.localeCompare(b.name));
        unmatchedRows.sort((a, b) => a.name.localeCompare(b.name));

        // Clear table body and re-append in new order
        tableBody.innerHTML = '';

        // Add matched rows first (full opacity)
        matchedRows.forEach(({ row }) => {
            row.style.opacity = '1';
            tableBody.appendChild(row);
        });

        // Add unmatched rows second (25% opacity)
        unmatchedRows.forEach(({ row }) => {
            row.style.opacity = '0.25';
            tableBody.appendChild(row);
        });

        // Headers should now be properly styled with CSS

        console.log(`Reordered: ${matchedRows.length} matched, ${unmatchedRows.length} unmatched`);
    }

    getColumnCellValue(row, column) {
        const cells = row.querySelectorAll('td');
        // Map column names to cell indices based on table structure
        // 0:checkbox, 1:slot, 2:name, 3:quality, 4:dropType, 5:location, 6:details, 7:collection, 8:notes, 9:actions
        const columnMap = {
            'collection': 7, // Collection (Phase) column
            'dropType': 4,   // Drop Type column  
            'location': 5    // Location column
        };
        
        const cellIndex = columnMap[column];
        if (cellIndex !== undefined && cells[cellIndex]) {
            return cells[cellIndex].textContent.trim();
        }
        return '';
    }

    getItemName(row) {
        const cells = row.querySelectorAll('td');
        // Name is in column 2 (0:checkbox, 1:slot, 2:name...)
        if (cells[2]) {
            return cells[2].textContent.trim();
        }
        return '';
    }

    rowContainsAnyTag(cellValue, tagNames, column) {
        if (!cellValue) return false;
        
        if (column === 'collection') {
            // For collection column, split by '/' and check each part
            const cellTags = cellValue.split('/').map(tag => tag.trim());
            return tagNames.some(searchTag => 
                cellTags.some(cellTag => cellTag.toLowerCase().includes(searchTag.toLowerCase()))
            );
        } else {
            // For dropType and location, direct comparison
            return tagNames.some(searchTag => 
                cellValue.toLowerCase().includes(searchTag.toLowerCase())
            );
        }
    }

    getTagClassName(tag) {
        return tag.toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    applyAllTagStyles() {
        Object.entries(this.columnTags).forEach(([column, tagMap]) => {
            tagMap.forEach((colors, tag) => {
                this.updateTagStyles(tag, colors.backgroundColor, colors.textColor);
            });
        });
    }

    addNewTag(charId, column) {
        const tagName = prompt(`Enter new ${column} tag name:`);
        if (!tagName || !tagName.trim()) return;
        
        const trimmed = tagName.trim();
        if (this.columnTags[column].has(trimmed)) {
            alert('Tag already exists!');
            return;
        }
        
        // Add new tag with random WCAG color
        this.columnTags[column].set(trimmed, this.generateWCAGColor());
        this.saveColumnTags();
        this.applyAllTagStyles();
        this.populateColumnTags(charId, column);
        
        // Refresh table if needed
        this.renderTable(this.currentCharacter);
    }

    deleteColumnTag(tag, column) {
        if (!confirm(`Delete "${tag}" tag? This will remove the tag from all items.`)) return;
        
        // Remove from tag map
        this.columnTags[column].delete(tag);
        
        // Remove from all items
        this.removeTagFromAllItems(tag, column);
        
        this.saveColumnTags();
        this.populateAllColumnTags();
        this.renderTable(this.currentCharacter);
    }

    removeTagFromAllItems(tag, column) {
        // Remove from CSV data
        this.csvData.forEach(item => {
            if (column === 'collection' && item.collection) {
                item.collection = item.collection.split('/').map(t => t.trim()).filter(t => t !== tag).join(' / ');
            } else if (item[column] === tag) {
                item[column] = '';
            }
        });
        
        // Remove from custom items
        Object.values(this.characters).forEach(char => {
            char.customItems.forEach(item => {
                if (column === 'collection' && item.collection) {
                    item.collection = item.collection.split('/').map(t => t.trim()).filter(t => t !== tag).join(' / ');
                } else if (item[column] === tag) {
                    item[column] = '';
                }
            });
        });
        
        this.saveData();
    }

    editColumnTag(tag, column) {
        this.currentEditingTag = tag;
        this.currentEditingColumn = column;
        
        // Set form values
        document.getElementById('tagName').value = tag;
        
        const colors = this.columnTags[column].get(tag);
        document.getElementById('backgroundColor').value = colors.backgroundColor;
        document.getElementById('textColor').value = colors.textColor;
        
        this.updateTagPreview();
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('editCollectionModal'));
        modal.show();
        
        // Setup live preview
        this.setupTagPreview();
    }


    editCollectionTag(tagName) {
        this.currentEditingTag = tagName;
        
        // Set form values
        document.getElementById('tagName').value = tagName;
        
        // Get current colors from CSS (or use defaults)
        const className = tagName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const existingElement = document.querySelector(`.phase-${className}`);
        
        let bgColor = '#6c757d';
        let textColor = '#ffffff';
        
        if (existingElement) {
            const computedStyle = window.getComputedStyle(existingElement);
            bgColor = this.rgbToHex(computedStyle.backgroundColor) || bgColor;
            textColor = this.rgbToHex(computedStyle.color) || textColor;
        }
        
        document.getElementById('backgroundColor').value = bgColor;
        document.getElementById('textColor').value = textColor;
        
        this.updateTagPreview();
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('editCollectionModal'));
        modal.show();
        
        // Setup live preview
        this.setupTagPreview();
    }

    setupTagPreview() {
        const bgInput = document.getElementById('backgroundColor');
        const textInput = document.getElementById('textColor');
        const nameInput = document.getElementById('tagName');
        
        [bgInput, textInput, nameInput].forEach(input => {
            input.addEventListener('input', () => this.updateTagPreview());
        });
    }

    updateTagPreview() {
        const preview = document.getElementById('previewPill');
        const bgColor = document.getElementById('backgroundColor').value;
        const textColor = document.getElementById('textColor').value;
        const tagName = document.getElementById('tagName').value || 'Sample Tag';
        
        preview.style.backgroundColor = bgColor;
        preview.style.borderColor = bgColor;
        preview.style.color = textColor;
        preview.textContent = tagName;
    }

    saveCollectionTag() {
        const oldTag = this.currentEditingTag;
        const newTag = document.getElementById('tagName').value.trim();
        const bgColor = document.getElementById('backgroundColor').value;
        const textColor = document.getElementById('textColor').value;
        const column = this.currentEditingColumn || 'collection';
        
        if (!newTag) {
            alert('Tag name cannot be empty');
            return;
        }
        
        // Check if new tag name already exists (if renamed)
        if (oldTag !== newTag && this.columnTags[column].has(newTag)) {
            alert('Tag name already exists!');
            return;
        }
        
        // Update tag in column tags
        if (oldTag !== newTag) {
            // Remove old tag and add new one
            this.columnTags[column].delete(oldTag);
            this.renameTagInAllItems(oldTag, newTag, column);
        }
        
        // Set/update colors
        this.columnTags[column].set(newTag, { backgroundColor: bgColor, textColor: textColor });
        
        // Update CSS for this tag
        this.updateTagStyles(newTag, bgColor, textColor);
        
        // Save and refresh
        this.saveColumnTags();
        this.populateAllColumnTags();
        this.renderTable(this.currentCharacter);
        this.populateFilterOptions(this.currentCharacter);
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('editCollectionModal'));
        modal.hide();
    }

    updateTagStyles(tagName, backgroundColor, textColor) {
        const className = tagName.toLowerCase().replace(/[^a-z0-9]/g, '');
        
        // Remove existing style if it exists
        const existingStyle = document.getElementById(`custom-tag-${className}`);
        if (existingStyle) existingStyle.remove();
        
        // Add new style
        const style = document.createElement('style');
        style.id = `custom-tag-${className}`;
        style.textContent = `
            .phase-${className} {
                background-color: ${backgroundColor} !important;
                border-color: ${backgroundColor} !important;
                color: ${textColor} !important;
            }
        `;
        document.head.appendChild(style);
        
        // Save to localStorage for persistence
        const customColors = JSON.parse(localStorage.getItem('customTagColors') || '{}');
        customColors[tagName] = { backgroundColor, textColor };
        localStorage.setItem('customTagColors', JSON.stringify(customColors));
    }

    renameTagInAllItems(oldTag, newTag, column = 'collection') {
        // Update CSV data
        this.csvData.forEach(item => {
            if (column === 'collection' && item.collection && item.collection.includes(oldTag)) {
                item.collection = item.collection.split('/').map(tag => 
                    tag.trim() === oldTag ? newTag : tag.trim()
                ).join(' / ');
            } else if (item[column] === oldTag) {
                item[column] = newTag;
            }
        });
        
        // Update custom items for all characters
        Object.values(this.characters).forEach(char => {
            char.customItems.forEach(item => {
                if (column === 'collection' && item.collection && item.collection.includes(oldTag)) {
                    item.collection = item.collection.split('/').map(tag => 
                        tag.trim() === oldTag ? newTag : tag.trim()
                    ).join(' / ');
                } else if (item[column] === oldTag) {
                    item[column] = newTag;
                }
            });
        });
        
        this.saveData();
    }

    rgbToHex(rgb) {
        if (!rgb || rgb === 'transparent') return null;
        
        const result = rgb.match(/\d+/g);
        if (!result) return null;
        
        return "#" + ((1 << 24) + (parseInt(result[0]) << 16) + (parseInt(result[1]) << 8) + parseInt(result[2])).toString(16).slice(1);
    }

    loadCustomTagColors() {
        const customColors = JSON.parse(localStorage.getItem('customTagColors') || '{}');
        Object.entries(customColors).forEach(([tagName, colors]) => {
            this.updateTagStyles(tagName, colors.backgroundColor, colors.textColor);
        });
        
        // Apply default colors for any tags that don't have custom colors
        this.applyDefaultTagColors();
    }

    applyDefaultTagColors() {
        // Get existing custom colors to avoid overriding them
        const customColors = JSON.parse(localStorage.getItem('customTagColors') || '{}');
        
        // Define default colors that match our CSS
        const defaultColors = {
            'Phase 1 (MC)': { backgroundColor: '#dc3545', textColor: '#ffffff' },
            'Phase 2 (PvE, PvP)': { backgroundColor: '#fd7e14', textColor: '#ffffff' },
            'Phase 3 (BWL)': { backgroundColor: '#ffc107', textColor: '#000000' },
            'Phase 4 (ZG)': { backgroundColor: '#20c997', textColor: '#ffffff' },
            'Phase 5 (AQ)': { backgroundColor: '#0dcaf0', textColor: '#000000' },
            'Phase 6 (Naxx)': { backgroundColor: '#6f42c1', textColor: '#ffffff' },
            'T0': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'T0.5': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'T1': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'T2': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'T2.5': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'T3': { backgroundColor: '#6c757d', textColor: '#ffffff' },
            'Factions': { backgroundColor: '#198754', textColor: '#ffffff' },
            'Titles': { backgroundColor: '#0d6efd', textColor: '#ffffff' },
            'Toys Fun Items': { backgroundColor: '#e83e8c', textColor: '#ffffff' },
            'Quests': { backgroundColor: '#795548', textColor: '#ffffff' },
            'Engineering': { backgroundColor: '#ff5722', textColor: '#ffffff' }
        };
        
        // Apply default colors for tags that don't have custom colors
        Object.entries(defaultColors).forEach(([tagName, colors]) => {
            if (!customColors[tagName]) {
                this.updateTagStyles(tagName, colors.backgroundColor, colors.textColor);
            }
        });
    }

    // Event Binding
    bindEvents() {
        // Add character button
        document.getElementById('addCharacterBtn')?.addEventListener('click', () => {
            const modal = new bootstrap.Modal(document.getElementById('addCharacterModal'));
            modal.show();
        });
        
        // Add item buttons (for all characters)
        this.setupAddItemButtons();
        
        // Theme toggle
        document.getElementById('themeToggle')?.addEventListener('change', (e) => {
            this.toggleTheme(e.target.checked);
        });
        
        // Bind filter events for all characters
        this.bindFilterEvents();
        
        // Bind sorting events
        this.bindSortEvents();
        
        // Enter key for character name
        document.getElementById('characterNameInput')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addCharacter();
            }
        });
    }

    bindFilterEvents() {
        // Use event delegation for dynamically created elements
        document.addEventListener('input', (e) => {
            if (e.target.id && e.target.id.includes('search-filter-')) {
                const charId = e.target.id.replace('search-filter-', '');
                this.renderTable(charId);
            }
        });
        
        document.addEventListener('change', (e) => {
            if (e.target.id && (
                e.target.id.includes('-filter-') || 
                e.target.id.includes('show-collected-') || 
                e.target.id.includes('show-uncollected-')
            )) {
                const charId = e.target.id.split('-').pop();
                this.renderTable(charId);
            }
        });
    }

    bindSortEvents() {
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('sortable') || e.target.parentElement?.classList.contains('sortable')) {
                const header = e.target.classList.contains('sortable') ? e.target : e.target.parentElement;
                const column = header.dataset.sort;
                
                if (this.sortColumn === column) {
                    this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
                } else {
                    this.sortColumn = column;
                    this.sortDirection = 'asc';
                }
                
                // Update sort indicators
                document.querySelectorAll('.sortable').forEach(el => {
                    el.classList.remove('sort-asc', 'sort-desc');
                });
                header.classList.add(`sort-${this.sortDirection}`);
                
                this.renderTable(this.currentCharacter);
            }
        });
    }

    // Theme Management
    setupTheme() {
        const savedTheme = localStorage.getItem('wowTrackerTheme');
        const isDark = savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
        
        document.body.classList.toggle('dark-theme', isDark);
        document.body.classList.toggle('light-theme', !isDark);
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) themeToggle.checked = isDark;
    }

    toggleTheme(isDark) {
        document.body.classList.toggle('dark-theme', isDark);
        document.body.classList.toggle('light-theme', !isDark);
        localStorage.setItem('wowTrackerTheme', isDark ? 'dark' : 'light');
    }
}

// Initialize the tracker
let tracker;
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, creating CollectionTracker...');
    tracker = new CollectionTracker();
    console.log('tracker created:', tracker);
    
    // Also make it available globally for onclick handlers
    window.tracker = tracker;
});
