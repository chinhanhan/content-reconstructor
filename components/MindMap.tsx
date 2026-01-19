import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { GraphNode, GraphLink } from '../types';

interface MindMapProps {
  nodes: GraphNode[];
  links: GraphLink[];
}

const MindMap: React.FC<MindMapProps> = ({ nodes, links }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !wrapperRef.current || nodes.length === 0) return;

    const width = wrapperRef.current.clientWidth;
    const height = wrapperRef.current.clientHeight;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous

    // Create a simulation
    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(100))
      .force("charge", d3.forceManyBody().strength(-300))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide().radius(40));

    // Define arrow markers
    svg.append("defs").selectAll("marker")
      .data(["end"])
      .enter().append("marker")
      .attr("id", "arrow")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 25)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#94a3b8");

    const link = svg.append("g")
      .selectAll("line")
      .data(links)
      .enter().append("line")
      .attr("stroke", "#cbd5e1")
      .attr("stroke-width", 2)
      .attr("marker-end", "url(#arrow)");

    const node = svg.append("g")
      .selectAll("g")
      .data(nodes)
      .enter().append("g")
      .call(d3.drag<SVGGElement, any>()
        .on("start", (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on("end", (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    // Logic for Decay Visuals
    // 1. Color: Healthy (1.0) is saturated blue/green. Decayed (0.0) is gray.
    const colorScale = d3.scaleLinear<string>()
      .domain([0, 1])
      .range(["#cbd5e1", "#3b82f6"]); // Gray to Blue

    // Circles
    node.append("circle")
      .attr("r", (d: any) => {
          // Shrink logic: Healthy nodes are full size, decayed are 70% size
          const baseSize = d.val ? 15 + (d.val * 2) : 20;
          return baseSize * (0.7 + (d.health * 0.3)); 
      })
      .attr("fill", (d: any) => colorScale(d.health))
      .attr("stroke", (d: any) => d.health < 0.3 ? "#ef4444" : "none") // Red stroke if critical
      .attr("stroke-width", (d: any) => d.health < 0.3 ? 2 : 0)
      .attr("class", "shadow-lg cursor-grab transition-colors duration-300");

    // Add visual indicator for "Withered" (Low health)
    // We can use a simple pulse animation class in CSS, but here we can add a static cue or use D3 transition
    // For this patch, we'll use a visual 'cracked' texture or just the gray color + stroke which is handled above.

    // Labels
    node.append("text")
      .text((d: any) => d.label)
      .attr("x", 0)
      .attr("y", (d: any) => - (d.val ? 20 + (d.val * 2) : 35))
      .attr("text-anchor", "middle")
      .attr("class", "text-xs font-semibold fill-slate-700 select-none bg-white/80 p-1 rounded backdrop-blur-sm")
      .style("opacity", (d: any) => 0.5 + (d.health * 0.5)); // Fade label text too

    // Add health bar below node
    node.append("rect")
      .attr("x", -10)
      .attr("y", (d: any) => (d.val ? 15 + (d.val * 2) : 20) + 5)
      .attr("width", 20)
      .attr("height", 3)
      .attr("fill", "#e2e8f0");
      
    node.append("rect")
      .attr("x", -10)
      .attr("y", (d: any) => (d.val ? 15 + (d.val * 2) : 20) + 5)
      .attr("width", (d: any) => 20 * d.health)
      .attr("height", 3)
      .attr("fill", (d: any) => d.health > 0.6 ? "#10b981" : (d.health > 0.3 ? "#f59e0b" : "#ef4444"));

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodes, links]);

  return (
    <div ref={wrapperRef} className="w-full h-full relative bg-slate-50 overflow-hidden rounded-xl border border-slate-200">
      <div className="absolute top-4 left-4 z-10 bg-white/80 backdrop-blur-sm p-4 rounded-lg shadow-sm border border-slate-100 max-w-xs">
         <h3 className="font-serif font-bold text-slate-800">Knowledge Map</h3>
         <p className="text-xs text-slate-500 mt-1">
           <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1"></span> Healthy
           <span className="inline-block w-2 h-2 bg-gray-400 rounded-full ml-2 mr-1"></span> Withering
         </p>
         <p className="text-xs text-slate-400 mt-2 italic">
           Nodes shrink and turn gray if neglected. Review to restore them.
         </p>
      </div>
      <svg ref={svgRef} className="w-full h-full" />
    </div>
  );
};

export default MindMap;
