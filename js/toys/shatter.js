class ShatterToy extends BaseToy {
    constructor() {
        super();
        this.activeCracks = [];
        this.glassShards = [];
        this.crackCount = 0;
        this.isShattered = false;
        this.objectTypes = ['bottle', 'tumbler', 'plate', 'wineglass', 'bulb', 'flask'];
        this.currentObjIndex = 0;
    }

    defineGlassPath(ctx, cx, cy, type) {
        ctx.beginPath();
        if (type === 'bottle') {
            const w = 90; const h = 260;
            ctx.moveTo(cx - w/2, cy + h/2); ctx.lineTo(cx + w/2, cy + h/2); ctx.lineTo(cx + w/2, cy - h/6);
            ctx.quadraticCurveTo(cx + w/2, cy - h/3, cx + w/6, cy - h/2.5); ctx.lineTo(cx + w/6, cy - h/2);
            ctx.lineTo(cx - w/6, cy - h/2); ctx.lineTo(cx - w/6, cy - h/2.5);
            ctx.quadraticCurveTo(cx - w/2, cy - h/3, cx - w/2, cy - h/6); ctx.closePath();
        } else if (type === 'tumbler') {
            const w = 110; const h = 150;
            ctx.moveTo(cx - w/2.5, cy + h/2); ctx.lineTo(cx + w/2.5, cy + h/2);
            ctx.lineTo(cx + w/2, cy - h/2); ctx.lineTo(cx - w/2, cy - h/2); ctx.closePath();
        } else if (type === 'plate') { ctx.arc(cx, cy, 130, 0, Math.PI * 2);
        } else if (type === 'wineglass') {
            const w = 110; const h = 220;
            ctx.moveTo(cx - w/2, cy - h/2); ctx.lineTo(cx + w/2, cy - h/2);
            ctx.quadraticCurveTo(cx + w/2, cy + h/8, cx + 8, cy + h/3.5); ctx.lineTo(cx + 8, cy + h/2 - 10);
            ctx.lineTo(cx + w/2.5, cy + h/2); ctx.lineTo(cx - w/2.5, cy + h/2);
            ctx.lineTo(cx - 8, cy + h/2 - 10); ctx.lineTo(cx - 8, cy + h/3.5);
            ctx.quadraticCurveTo(cx - w/2, cy + h/8, cx - w/2, cy - h/2); ctx.closePath();
        } else if (type === 'bulb') {
            ctx.moveTo(cx - 25, cy + 100); ctx.lineTo(cx + 25, cy + 100); ctx.lineTo(cx + 25, cy + 60);
            ctx.quadraticCurveTo(cx + 80, cy, cx + 80, cy - 40); ctx.arc(cx, cy - 40, 80, 0, Math.PI, true);
            ctx.quadraticCurveTo(cx - 80, cy, cx - 25, cy + 60); ctx.closePath();
        } else if (type === 'flask') {
            const w = 160; const h = 220; const neck = 45;
            ctx.moveTo(cx - neck/2, cy - h/2); ctx.lineTo(cx + neck/2, cy - h/2); ctx.lineTo(cx + neck/2, cy - h/6);
            ctx.lineTo(cx + w/2, cy + h/2 - 15); ctx.quadraticCurveTo(cx + w/2, cy + h/2, cx + w/2 - 15, cy + h/2);
            ctx.lineTo(cx - w/2 + 15, cy + h/2); ctx.quadraticCurveTo(cx - w/2, cy + h/2, cx - w/2, cy + h/2 - 15);
            ctx.lineTo(cx - neck/2, cy - h/6); ctx.closePath();
        }
    }

    update(dt) {
        for (let c of this.activeCracks) { if (c.progress < 1) c.progress = Math.min(1, c.progress + c.speed * dt); }
        for (let i = this.glassShards.length - 1; i >= 0; i--) {
            let s = this.glassShards[i]; s.vy += 0.5 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vrot * dt;
            s.alpha -= 0.015 * dt; if (s.alpha <= 0) this.glassShards.splice(i, 1);
        }
    }

    draw(ctx) {
        const bgGrad = ctx.createRadialGradient(this.width/2, this.height/2, 0, this.width/2, this.height/2, this.width);
        bgGrad.addColorStop(0, '#1e293b'); bgGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, this.width, this.height);

        let cx = this.width / 2; let cy = this.height / 2; let objType = this.objectTypes[this.currentObjIndex];
        if (!this.isShattered) {
            ctx.save(); this.defineGlassPath(ctx, cx, cy, objType); ctx.clip();
            ctx.fillStyle = 'rgba(226, 232, 240, 0.04)'; ctx.fill();
            const glare = ctx.createLinearGradient(cx-100, cy-100, cx+100, cy+100);
            glare.addColorStop(0, 'rgba(255,255,255,0)'); glare.addColorStop(0.5, 'rgba(255,255,255,0.12)'); glare.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = glare; ctx.fill();

            if (this.activeCracks.length > 0) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 2;
                ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(255,255,255,0.6)'; ctx.shadowBlur = 6;
                for (let c of this.activeCracks) {
                    ctx.beginPath();
                    for (let path of c.paths) {
                        if (path.length < 2) continue;
                        let targetIndex = c.progress * (path.length - 1); let fullSegs = Math.floor(targetIndex); let frac = targetIndex - fullSegs;
                        ctx.moveTo(path[0].x, path[0].y);
                        for (let i = 1; i <= fullSegs; i++) ctx.lineTo(path[i].x, path[i].y);
                        if (fullSegs < path.length - 1 && frac > 0) {
                            ctx.lineTo(path[fullSegs].x + (path[fullSegs+1].x - path[fullSegs].x)*frac, path[fullSegs].y + (path[fullSegs+1].y - path[fullSegs].y)*frac);
                        }
                    }
                    ctx.stroke();
                }
                ctx.shadowBlur = 0;
            }
            ctx.restore();
            this.defineGlassPath(ctx, cx, cy, objType); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; ctx.stroke();
            if (objType === 'plate') { ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI*2); ctx.stroke(); }
        }
        for (let s of this.glassShards) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.beginPath(); ctx.moveTo(s.pts[0].x, s.pts[0].y);
            for (let i=1; i<s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y); ctx.closePath();
            ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha*0.4})`; ctx.strokeStyle = `rgba(255, 255, 255, ${s.alpha*0.8})`;
            ctx.lineWidth = 1; ctx.fill(); ctx.stroke(); ctx.restore();
        }
        if (this.isShattered && this.glassShards.length < 30) {
            const fontPx = Math.max(14, Math.min(20, this.width * 0.04));
            ctx.fillStyle = `rgba(148, 163, 184, ${1 - this.glassShards.length/30})`;
            ctx.font = `300 ${fontPx}px Quicksand, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('TAP FOR NEXT', this.width / 2, Math.min(this.height - 24, this.height * 0.88));
        }
    }

    handlePointerDown(e) {
        window.audioManager.init();
        if (this.isShattered) {
            this.isShattered = false; this.activeCracks = []; this.crackCount = 0; this.glassShards = [];
            this.currentObjIndex = (this.currentObjIndex+1)%this.objectTypes.length; return;
        }
        this.crackCount++;
        if (this.crackCount >= 4) {
            window.audioManager.playShatter(); this.isShattered = true; this.activeCracks = []; this.crackCount = 0;
            let cx = this.width/2, cy = this.height/2;
            for (let i = 0; i < 60; i++) {
                let pts = []; let numPts = Math.floor(Math.random()*4)+3;
                for (let j=0; j<numPts; j++) { let a=(j/numPts)*Math.PI*2+(Math.random()-0.5)*0.5; let r=Math.random()*35+15; pts.push({x:Math.cos(a)*r,y:Math.sin(a)*r}); }
                this.glassShards.push({x: cx+(Math.random()-0.5)*160, y: cy+(Math.random()-0.5)*160, vx: (Math.random()-0.5)*18, vy: (Math.random()-0.5)*15-5, rot: Math.random()*Math.PI*2, vrot: (Math.random()-0.5)*0.4, pts: pts, alpha: 1});
            }
            return;
        }
        window.audioManager.playTink();
        let cx = this.width/2, cy = this.height/2;
        let startX = cx + (e.clientX - cx)*0.3; let startY = cy + (e.clientY - cy)*0.3;
        let generatedPaths = [];
        for (let i = 0; i < Math.floor(Math.random()*5)+5; i++) {
            let px = startX, py = startY; let angle = Math.random()*Math.PI*2; let path = [{x: px, y: py}];
            for (let j=0; j<Math.floor(Math.random()*5)+4; j++) {
                let len = Math.random()*60+30; angle += (Math.random()-0.5)*1.5;
                px += Math.cos(angle)*len; py += Math.sin(angle)*len; path.push({x: px, y: py});
            }
            generatedPaths.push(path);
        }
        this.activeCracks.push({paths: generatedPaths, progress: 0, speed: 0.03 + Math.random()*0.02});
    }
}
