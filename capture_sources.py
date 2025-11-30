#!/usr/bin/env python3
"""
Capture all important source files from the project for AI debugging assistance.
Includes: TypeScript, JavaScript, JSX, HTML, CSS, JSON, Markdown, and config files.
Excludes node_modules, build artifacts, and other non-relevant files.
Organizes output by category for easy AI parsing.
"""

import os
import sys
from pathlib import Path

# Directories and files to exclude
EXCLUDED_DIRS = {
    'node_modules',
    '.git',
    'build',
    'dist',
    '.next',
    '.cache',
    'coverage',
    '.vscode',
    '.idea',
    '__pycache__',
    'venv',
    'env',
    '.env',
}

# Files to exclude (by name or pattern)
EXCLUDED_FILES = {
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    '.DS_Store',
}

# File extensions to include
INCLUDED_EXTENSIONS = {
    '.html', '.js', '.css', '.json', '.jsx', 
    '.ts', '.tsx',  # TypeScript files
    '.md',  # Markdown documentation
}

# Important config files to always include (even if not matching extensions)
IMPORTANT_CONFIG_FILES = {
    'package.json',
    'tsconfig.json',
    'tsconfig.node.json',
    'vite.config.ts',
    'vite.config.js',
    '.gitignore',
    'README.md',
}

# Minified files to exclude (contains .min. in path)
EXCLUDE_MINIFIED = True


def should_exclude_file(file_path: Path) -> bool:
    """Check if a file should be excluded."""
    # Check if file name is in excluded list
    if file_path.name in EXCLUDED_FILES:
        return True
    
    # Check if it's a minified file
    if EXCLUDE_MINIFIED and '.min.' in file_path.name:
        return True
    
    # Check if any parent directory is excluded
    for part in file_path.parts:
        if part in EXCLUDED_DIRS:
            return True
    
    return False


def should_include_file(file_path: Path) -> bool:
    """Check if a file should be included."""
    # Always include important config files
    if file_path.name in IMPORTANT_CONFIG_FILES:
        return not should_exclude_file(file_path)
    
    # Must have correct extension
    if file_path.suffix not in INCLUDED_EXTENSIONS:
        return False
    
    # Must not be excluded
    if should_exclude_file(file_path):
        return False
    
    return True


def get_file_category(file_path: Path) -> str:
    """Categorize file by extension."""
    ext = file_path.suffix.lower()
    name = file_path.name.lower()
    
    # Check for config files first
    if name in IMPORTANT_CONFIG_FILES or 'config' in name:
        if ext == '.json' or name.endswith('.json'):
            return 'Config'
        elif ext in ['.ts', '.js'] or name.endswith(('.ts', '.js')):
            return 'Config'
        else:
            return 'Config'
    
    if ext == '.html':
        return 'HTML'
    elif ext == '.js':
        return 'JavaScript'
    elif ext == '.jsx':
        return 'JSX'
    elif ext == '.ts':
        return 'TypeScript'
    elif ext == '.tsx':
        return 'TypeScript'
    elif ext == '.css':
        return 'CSS'
    elif ext == '.json':
        return 'JSON'
    elif ext == '.md':
        return 'Documentation'
    return 'Other'


def organize_files_by_category(files: list[Path]) -> dict[str, list[Path]]:
    """Organize files by category."""
    organized = {
        'Config': [],
        'Documentation': [],
        'TypeScript': [],
        'JavaScript': [],
        'JSX': [],
        'HTML': [],
        'CSS': [],
        'JSON': [],
        'Other': []
    }
    
    for file_path in files:
        category = get_file_category(file_path)
        if category not in organized:
            category = 'Other'
        organized[category].append(file_path)
    
    # Sort files within each category by path
    for category in organized:
        organized[category].sort(key=lambda p: str(p))
    
    return organized


def read_file_content(file_path: Path) -> str:
    """Read file content, handling encoding errors gracefully."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            return f.read()
    except UnicodeDecodeError:
        # Try with different encoding
        try:
            with open(file_path, 'r', encoding='latin-1') as f:
                return f.read()
        except Exception as e:
            return f"[ERROR: Could not read file - {e}]"
    except Exception as e:
        return f"[ERROR: Could not read file - {e}]"


def main():
    """Main function to capture and organize source files."""
    # Get project root (current directory)
    project_root = Path.cwd()
    
    print(f"Scanning project root: {project_root}")
    print(f"Looking for files with extensions: {', '.join(INCLUDED_EXTENSIONS)}")
    print(f"Excluding directories: {', '.join(sorted(EXCLUDED_DIRS))}")
    print()
    
    # Find all relevant files
    all_files = []
    for root, dirs, files in os.walk(project_root):
        # Remove excluded directories from dirs list to prevent traversal
        dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
        
        for file in files:
            file_path = Path(root) / file
            # Convert to relative path for cleaner output
            try:
                rel_path = file_path.relative_to(project_root)
            except ValueError:
                # File is outside project root, skip
                continue
            
            if should_include_file(rel_path):
                all_files.append(rel_path)
    
    print(f"Found {len(all_files)} files to include")
    print()
    
    # Organize by category
    organized = organize_files_by_category(all_files)
    
    # Prepare output
    output_lines = []
    
    # Header
    output_lines.append("=" * 80)
    output_lines.append("PROJECT SOURCE FILES")
    output_lines.append("=" * 80)
    output_lines.append("")
    output_lines.append(f"Total files captured: {len(all_files)}")
    output_lines.append("")
    output_lines.append("=" * 80)
    output_lines.append("")
    
    # Output by category (prioritize important categories first)
    category_order = ['Config', 'Documentation', 'TypeScript', 'JavaScript', 'JSX', 'HTML', 'CSS', 'JSON', 'Other']
    for category in category_order:
        files = organized[category]
        if not files:
            continue
        
        output_lines.append("")
        output_lines.append("=" * 80)
        output_lines.append(f"CATEGORY: {category} ({len(files)} files)")
        output_lines.append("=" * 80)
        output_lines.append("")
        
        for file_path in files:
            # File header
            output_lines.append("")
            output_lines.append("-" * 80)
            output_lines.append(f"FILE: {file_path}")
            output_lines.append(f"CATEGORY: {category}")
            output_lines.append(f"EXTENSION: {file_path.suffix}")
            output_lines.append("-" * 80)
            output_lines.append("")
            
            # File content
            content = read_file_content(project_root / file_path)
            output_lines.append(content)
            
            # File footer
            output_lines.append("")
            output_lines.append("-" * 80)
            output_lines.append(f"END OF FILE: {file_path}")
            output_lines.append("-" * 80)
            output_lines.append("")
    
    # Write output
    output_file = project_root / 'all_sources.txt'
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write('\n'.join(output_lines))
    
    print(f"Output written to: {output_file}")
    print(f"Total size: {output_file.stat().st_size / 1024 / 1024:.2f} MB")
    
    # Print summary
    print()
    print("Summary by category:")
    category_order = ['Config', 'Documentation', 'TypeScript', 'JavaScript', 'JSX', 'HTML', 'CSS', 'JSON', 'Other']
    for category in category_order:
        count = len(organized[category])
        if count > 0:
            print(f"  {category}: {count} files")


if __name__ == '__main__':
    main()

