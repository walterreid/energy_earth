import { useState, useEffect } from 'react';
import { useGameState } from '../../context/GameStateContext';
import './TechTreeOverlay.css';

interface TechNode {
  id: string;
  name: string;
  description: string;
  cost: number;
  prerequisites: string[];
  unlocks: string[];
  branch: string;
  effect?: {
    type: string;
    value: number;
  };
}

interface TechTreeData {
  nodes: TechNode[];
  branches: Array<{
    id: string;
    name: string;
    color: string;
  }>;
}

export default function TechTreeOverlay({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGameState();
  const [techTree, setTechTree] = useState<TechTreeData | null>(null);
  const [selectedNode, setSelectedNode] = useState<TechNode | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    // Load tech tree data
    const techTreeData = (window as any).techTreeCache;
    if (techTreeData) {
      setTechTree(techTreeData);
    } else {
      // Fallback: fetch if not cached
      fetch('/data/tech_tree.json')
        .then(res => res.json())
        .then(data => setTechTree(data))
        .catch(err => console.error('Failed to load tech tree:', err));
    }
  }, []);

  if (!techTree) {
    return (
      <div className="tech-tree-overlay">
        <div className="tech-tree-content">
          <p>Loading tech tree...</p>
        </div>
      </div>
    );
  }

  const isNodeAvailable = (node: TechNode): boolean => {
    return node.prerequisites.every(prereq => state.tech.unlockedIds.includes(prereq));
  };

  const isNodeUnlocked = (node: TechNode): boolean => {
    return state.tech.unlockedIds.includes(node.id);
  };

  const canAfford = (cost: number): boolean => {
    return state.resources.researchPoints >= cost;
  };

  const handleNodeClick = (node: TechNode) => {
    if (isNodeUnlocked(node)) return; // Already unlocked
    if (!isNodeAvailable(node)) return; // Prerequisites not met
    if (!canAfford(node.cost)) return; // Can't afford

    setSelectedNode(node);
    setShowConfirm(true);
  };

  const handleConfirm = () => {
    if (selectedNode) {
      dispatch({ type: 'RESEARCH_TECH', techId: selectedNode.id });
      setShowConfirm(false);
      setSelectedNode(null);
    }
  };

  const getBranchNodes = (branchId: string): TechNode[] => {
    return techTree.nodes.filter(node => node.branch === branchId);
  };

  return (
    <div className="tech-tree-overlay">
      <div className="tech-tree-content">
        <div className="tech-tree-header">
          <h2>Research & Technology</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="tech-tree-resources">
          Research Points: <strong>{Math.floor(state.resources.researchPoints)}</strong>
        </div>

        <div className="tech-tree-branches">
          {techTree.branches.map(branch => {
            const branchNodes = getBranchNodes(branch.id);
            return (
              <div key={branch.id} className="tech-branch">
                <h3 style={{ color: branch.color }}>{branch.name}</h3>
                <div className="tech-nodes">
                  {branchNodes.map(node => {
                    const available = isNodeAvailable(node);
                    const unlocked = isNodeUnlocked(node);
                    const affordable = canAfford(node.cost);
                    const clickable = available && !unlocked && affordable;

                    return (
                      <div
                        key={node.id}
                        className={`tech-node ${unlocked ? 'unlocked' : ''} ${available && !unlocked ? 'available' : ''} ${!available ? 'locked' : ''} ${clickable ? 'clickable' : ''}`}
                        onClick={() => handleNodeClick(node)}
                        title={node.description}
                      >
                        <div className="tech-node-header">
                          <span className="tech-node-name">{node.name}</span>
                          {unlocked && <span className="tech-node-check">✓</span>}
                        </div>
                        <div className="tech-node-cost">Cost: {node.cost} RP</div>
                        {!available && node.prerequisites.length > 0 && (
                          <div className="tech-node-prereqs">
                            Requires: {node.prerequisites.join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {showConfirm && selectedNode && (
          <div className="tech-confirm-modal">
            <div className="tech-confirm-content">
              <h3>Research {selectedNode.name}?</h3>
              <p>{selectedNode.description}</p>
              <p>Cost: <strong>{selectedNode.cost} Research Points</strong></p>
              <div className="tech-confirm-actions">
                <button onClick={handleConfirm} className="confirm-button">
                  Confirm
                </button>
                <button onClick={() => { setShowConfirm(false); setSelectedNode(null); }} className="cancel-button">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

