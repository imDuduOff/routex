use std::alloc::{alloc, dealloc, Layout};
use std::collections::BinaryHeap;

#[no_mangle]
pub extern "C" fn routex_alloc(len: usize) -> *mut u8 {
    let layout = Layout::from_size_align(len.max(1), 1).unwrap();
    unsafe { alloc(layout) }
}

#[no_mangle]
pub unsafe extern "C" fn routex_free(ptr: *mut u8, len: usize) {
    let layout = Layout::from_size_align(len.max(1), 1).unwrap();
    dealloc(ptr, layout);
}

struct State {
    f: i32,
    g: i32,
    node: i32,
}

impl PartialEq for State {
    fn eq(&self, other: &Self) -> bool {
        self.f == other.f && self.g == other.g && self.node == other.node
    }
}

impl Eq for State {}

impl PartialOrd for State {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for State {
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        other
            .f
            .cmp(&self.f)
            .then_with(|| other.g.cmp(&self.g))
            .then_with(|| other.node.cmp(&self.node))
    }
}

fn heuristic(w: i32, node: i32, tx: i32, ty: i32) -> i32 {
    let x = node % w;
    let y = node / w;
    (x - tx).abs() + (y - ty).abs()
}

#[no_mangle]
pub extern "C" fn routex_find_path(
    w: i32,
    h: i32,
    passable: *const u8,
    sx: i32,
    sy: i32,
    tx: i32,
    ty: i32,
    out: *mut i32,
    out_cap: i32,
) -> i32 {
    let total = w * h;
    if total <= 0 || w <= 0 || h <= 0 {
        return -1;
    }
    if sx < 0 || sy < 0 || tx < 0 || ty < 0 || sx >= w || sy >= h || tx >= w || ty >= h {
        return -1;
    }
    let start = sy * w + sx;
    let goal = ty * w + tx;
    unsafe {
        if passable.is_null() || out.is_null() {
            return -1;
        }
        if passable.add(start as usize).read() == 0 || passable.add(goal as usize).read() == 0 {
            return -1;
        }
    }
    let mut g = vec![i32::MAX; total as usize];
    let mut came = vec![-1i32; total as usize];
    let mut closed = vec![false; total as usize];
    let mut heap: BinaryHeap<State> = BinaryHeap::new();
    g[start as usize] = 0;
    heap.push(State {
        f: heuristic(w, start, tx, ty),
        g: 0,
        node: start,
    });
    while let Some(State { node, .. }) = heap.pop() {
        if closed[node as usize] {
            continue;
        }
        if node == goal {
            let mut path = Vec::new();
            let mut current = node;
            while current != -1 {
                path.push(current);
                current = came[current as usize];
            }
            path.reverse();
            let len = path.len().min(out_cap as usize);
            unsafe {
                for (i, cell) in path.iter().take(len).enumerate() {
                    out.add(i).write(*cell);
                }
            }
            return len as i32;
        }
        closed[node as usize] = true;
        let x = node % w;
        let y = node / w;
        let neighbors = [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)];
        for (nx, ny) in neighbors {
            if nx < 0 || ny < 0 || nx >= w || ny >= h {
                continue;
            }
            let next = ny * w + nx;
            unsafe {
                if passable.add(next as usize).read() == 0 {
                    continue;
                }
            }
            if closed[next as usize] {
                continue;
            }
            let tentative = g[node as usize] + 1;
            if tentative < g[next as usize] {
                g[next as usize] = tentative;
                came[next as usize] = node;
                heap.push(State {
                    f: tentative + heuristic(w, next, tx, ty),
                    g: tentative,
                    node: next,
                });
            }
        }
    }
    -1
}
