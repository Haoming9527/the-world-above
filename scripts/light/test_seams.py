"""Exact coincidences pool in linear space, preserving discontinuities."""
import unittest
import numpy as np
from seams import coalesce


class CoincidentReceivers(unittest.TestCase):
    def test_weighted_energy_and_hemispheres(self):
        points=np.zeros((6,6),dtype='<f4')
        points[:,4]=1
        points[1,0]=-0.
        points[2,0]=np.nextafter(np.float32(0),np.float32(1))
        points[3,4]=-1
        points[4,4]=np.nextafter(np.float32(1),np.float32(0))
        rays=np.array([1,2,3,4,5,8])
        values=np.arange(6*18,dtype='<f4').reshape(6,18)
        source=values.copy()
        result=coalesce(points,values,rays)
        self.assertEqual(result,dict(groups=1,receivers=3,largest=3))
        np.testing.assert_array_equal(values[0],values[1])
        np.testing.assert_array_equal(values[1],values[5])
        np.testing.assert_array_equal(values[2:5],source[2:5])
        np.testing.assert_allclose(rays@values,rays@source,rtol=1.e-7)

    def test_no_duplicates(self):
        source=np.eye(6,dtype='<f4')
        values=source.copy()
        info=coalesce(source,values,np.ones(len(values)))
        self.assertEqual(info['groups'],0)
        np.testing.assert_array_equal(source,values)


if __name__=='__main__':
    unittest.main()
