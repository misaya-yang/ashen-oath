/** Phaser queues a display-list sort even if setDepth receives its current value. */
export function setChangedDepth<T extends {depth:number;setDepth(value:number):unknown}>(node:T,value:number):T{
  if(node.depth!==value)node.setDepth(value);
  return node;
}
