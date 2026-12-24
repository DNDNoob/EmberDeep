# Where hair grows on the average head, shared by the painted roots and the locks. Points are in the painter's frame: x to the head's left,
# y back, z up, from the point between the eyes. deg is the angle round the head: 0 ahead, 180 behind.
import numpy as np
LINE=([0,12,24,34,42,50,60,72,85,95,110,128,150,180],[.066,.068,.069,.060,.045,.034,.020,.004,-.020,-.022,-.004,-.040,-.060,-.064])
def inside_hairline(x,y,z):
    """how far above the hairline, in meters"""
    return z-np.interp(np.degrees(np.arctan2(np.abs(x),-(y-.083))),*LINE)
def beard_line(ax,lm):
    """the upper edge of a beard, as a height, from the mustache out to the sideburns. lm: landmarks in the same frame"""
    nz,mz,ez,mw=lm[33,2],lm[60:68,2].mean(),lm[36:48,2].mean(),np.abs(lm[[48,54],0]).mean()
    return np.interp(ax,[0,.012,mw+.004,.045,.058,.066,.075],[nz-.001,nz-.001,nz-.010,mz+.004,mz+.020,ez-.006,ez+.004])
